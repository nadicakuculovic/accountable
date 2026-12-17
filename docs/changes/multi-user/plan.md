# Plan: sign-in, search and a user menu

This plan builds `docs/changes/multi-user/intent.md` as the spec describes it: `docs/spec.md`, the three new area files `docs/specs/users.md`, `search.md` and `deployment.md`, and the changes to `app.md`, `look.md`, `architecture.md`, `development.md`, `sample-data.md`, `organizations.md`, `contacts.md`, `deals.md`, `activities.md` and `pipeline.md`. Where this plan and the spec disagree, the spec wins. If the build has to differ, the spec is updated in the same change and `docs/STATUS.md` says why.

## Files that change

The files are grouped in seven parts, A to G. No file is in two parts, so each part can be built by its own agent. A part can have work in more than one phase. A few files are hubs that wire in other parts' modules, such as `main.py` and `App.tsx`. Each hub belongs to one part, which wires the others in using the names fixed under "What the parts agree on". An agent that needs a change in another part's file asks that part's owner and doesn't edit it.

### What the parts agree on

**Backend**
- `accountable.settings`: `load_settings()` returns `Settings(mode, database_url, supabase_url, supabase_publishable_key)`, with `mode` `"local"` or `"supabase"`. It raises `SettingsError` with a plain message.
- `accountable.tables`: `users` (`id` String(36), `name`, `email`, `created_at`, `updated_at`), and `created_by` and `updated_by` (String(36), not null, linking to `users.id`) on `organizations`, `contacts`, `deals` and `activities`.
- `accountable.seed`: `SAMPLE_DATA_PERSON_ID` and `SAMPLE_DATA_PERSON_NAME = "Sample data migration"`.
- `accountable.auth.tokens`:
  - `Person(id, name, email)`
  - `checker_for(settings)`, which main.py calls at start, keeping the result on `app.state`
  - `PERSON`: a FastAPI dependency giving the `Person` from the token, or 401
- `accountable.auth.service.CHANGER`: a dependency that saves the person in `users` within the request's transaction (`TRANSACTION`) and gives their id.
- `accountable.auth.stand_in.TEAMMATES`: the three made-up teammates, with fixed ids.
- `accountable.auth.schemas.PersonRef`: `{id, name}`.
- **Routers:** `accountable.auth.router.router` and `accountable.search.router.router`. The stand-in route is on its own router, `accountable.auth.router.stand_in_router`, which `main.py` includes only in local mode, so in Supabase mode the route doesn't exist.
- **Services take the person's id** as the keyword argument `person_id`:
  - `create` and `update_` in organizations, contacts, deals and activities
  - `deals.service.change_stage` and `deals.board.move`
  - `contacts.service.make_customer` and `activities.service.add_stage_change`
- **`backend/tests/conftest.py`** gives `client`, signed in as Alex Rivera through `POST /api/auth/stand-in`, and `client_as(teammate_id)`, which gives a second client signed in as another teammate.

**Frontend**
- **`api/client.ts`:**
  - `configureAuth({ getToken, onUnauthorized })`, which the auth feature calls once at start, so `api/` doesn't import a feature
  - a 401 becomes an `ApiError` of kind `'signed-out'`
- **Components with no props:** `features/auth/AuthGate.tsx` exports `<AuthGate>{children}</AuthGate>`, `features/auth/UserMenu.tsx` exports `<UserMenu />`, and `features/search/SearchBox.tsx` exports `<SearchBox />`.
- **`components/AddedChanged.tsx`:**
  - exports the `PersonRef` and `Changed` types (`created_at`, `updated_at`, `created_by`, `updated_by`)
  - shows them with `<AddedChanged record={…} />` on record pages and `variant="timeline"` on timeline entries
- **`api/keys.ts`:** `keys.authConfig`, `keys.me` and `keys.search(q)`. Every change also refreshes the `search` keys.

**End-to-end**
- The browser's saved session is Alex Rivera's. A test that needs to be signed out uses `test.use(signedOut)`.
- `e2e/helpers.ts` exports `TEAMMATES`, and `Api.as(name)` sends requests as another teammate.

### Part A: backend platform (modes, database, migrations, `npm start`, Render)

New:
- `backend/accountable/settings.py`: reads `ACCOUNTABLE_MODE` and the three Supabase settings once. Supabase mode is the default. Local mode refuses to start where `RENDER` is set, and Supabase mode names any setting that's missing.
- `backend/accountable/migrate.py`:
  - brings a connection up to date (`upgrade head`)
  - marks a file from before migrations as being at `0001`: one that has the tables but no `alembic_version`
  - says whether the database had no tables before it ran
  - loads Alembic's config and scripts once per process, so the tests don't pay for it every time
- `backend/accountable/migrations/env.py`:
  - runs online, and offline for the Postgres SQL test
  - on SQLite, uses batch mode, turns foreign keys off for the run and runs `PRAGMA foreign_key_check` afterwards (Risks, R2)
- `backend/accountable/migrations/script.py.mako`: the template for new migrations.
- `backend/accountable/migrations/versions/0001_tables.py`: the four tables exactly as they were before this change. On Postgres, it turns on row-level security for them and for `alembic_version`.
- `backend/accountable/migrations/versions/0002_users.py`:
  - adds `users`, with row-level security on Postgres
  - adds the "Sample data migration" person
  - adds `created_by` and `updated_by` to the four tables, filled with that person for rows already there
- `backend/accountable/web.py`: serves `frontend/dist` in Supabase mode (`deployment.md`, "Serving the built frontend").
- `backend/accountable/local.py`: `uv run python -m accountable.local` sets local mode and runs uvicorn on 127.0.0.1:8000. This avoids setting an environment variable inside an npm script, which doesn't work the same way on Windows.
- `scripts/start.mjs`: `npm start`. It stops with a plain message if `.env` is missing, builds the frontend, then runs `uv run --env-file .env uvicorn accountable.main:create_app --factory --host 127.0.0.1 --port 8080`. `main.py` has no module-level `app`, since the settings decide which routes exist and reading them at import would break importing `main` in the tests; uvicorn builds the app with `--factory` everywhere it runs.
- `render.yaml`: one web service on the free plan, with the build and start commands, `/api/health`, `region: frankfurt`, `PYTHON_VERSION`, `TZ=UTC`, the three settings marked `sync: false`, `autoDeployTrigger: checksPass`, and no `branch:` line.
- `.env.example`: the three names, with values gitleaks doesn't read as secrets (R15).
- New tests: `backend/tests/test_settings.py`, `test_migrations.py` and `test_web.py`.

Changed:
- `backend/accountable/db.py`:
  - in local mode, SQLite as now
  - in Supabase mode, Postgres through psycopg: `postgresql://` turned into `postgresql+psycopg://`, `pool_size=5`, `max_overflow=0` and `pool_pre_ping=True`
  - `get_conn` and `TRANSACTION` as they are
- `backend/accountable/tables.py`: `users`, and `created_by` and `updated_by` on the four tables.
- `backend/accountable/main.py`:
  - **At start:** reads the settings, makes the engine, then runs the migrations and, for a new database, the sample data, all in one transaction. It keeps the token checker on `app.state`, and serves the built frontend in Supabase mode, mounted last.
  - **Routers:** health stays open. The auth router has the stand-in route only in local mode. Every feature router is included with `dependencies=[PERSON]`, and the search router is added in phase 2.
- `backend/accountable/seed.py`:
  - always runs in local mode, never reading `DATABASE_URL`, and brings the file up to date with the migrations first
  - `created_by` and `updated_by` are the sample-data person, and the reset empties `users` too, then adds that person back
- `pyproject.toml`, `uv.lock`:
  - adds Alembic, `psycopg[binary]` and `pyjwt[crypto]` ("New dependencies", below)
  - the description no longer says "for one person, running locally"
  - adds a `speed` pytest marker, left out by default with `addopts`
- `package.json` (root):
  - `dev:api` runs `accountable.local`
  - `start` and `prestart` (`ensure-installed.mjs`) are new
  - `test:speed` runs `pytest -m speed`
  - `test` runs api, web, speed and e2e
  - `check:quick` stays as it is, so it leaves the speed tests out
- `.github/workflows/ci.yml`: only its opening comment changes, to say the speed tests are left out too.
- `backend/tests/conftest.py`:
  - sets local mode
  - migrates a template file once for the run and copies it for each test
  - the signed-in `client` and `client_as`
  - a hook that fails any test taking more than a second (five when `CI` is set), and skips the `speed` tests
- `backend/tests/test_db.py`, `test_seed.py`, `test_reset.py` and `test_health.py`: rows they insert directly get `created_by` and `updated_by`. The sample data and the reset are checked for the person. `/api/health` stays open.
- `backend/tests/test_speed.py`: marked `speed`, and its rows get `created_by` and `updated_by`.

### Part B: backend sign-in and who changed each record

New:
- `backend/accountable/auth/__init__.py`: empty, like the other features'.
- `backend/accountable/auth/tokens.py`:
  - **The check:** reads the `Authorization: Bearer` header and checks the signature, expiry and audience `authenticated`. It accepts only the algorithm the key is for (ES256) and takes the person from `sub`, `email` and `user_metadata.display_name`.
  - **In Supabase mode:** PyJWT's `PyJWKClient` fetches `SUPABASE_URL/auth/v1/.well-known/jwks.json` and keeps the keys. An unknown key id triggers a new fetch at most once a minute.
  - **In local mode:** checks with the stand-in's public key.
- `backend/accountable/auth/stand_in.py`: the three teammates with fixed ids and `accountable.test` emails. It makes a P-256 key at start and issues 12-hour tokens shaped like Supabase's.
- `backend/accountable/auth/service.py`: `remember(conn, person)` inserts the person or updates their name and email, with each dialect's `on_conflict_do_update` (R9). It also holds `CHANGER`.
- `backend/accountable/auth/router.py`: `GET /api/auth/config`, `POST /api/auth/stand-in` and `GET /api/me`.
- `backend/accountable/auth/schemas.py`: `PersonRef`, the config, `Me`, the stand-in request and the token.
- New tests: `backend/tests/test_tokens.py`, `test_auth.py` and `test_who_changed.py`.

Changed. The routers pass `person_id` from `CHANGER`. The services set `created_by` and `updated_by`. Their selects join `users` twice to return both as `{id, name}`, so lists and single records share one shape:
- `backend/accountable/organizations/router.py`, `service.py` and `schemas.py`
- `backend/accountable/contacts/router.py`, `service.py` and `schemas.py`. `make_customer` takes the person.
- `backend/accountable/deals/router.py`, `service.py`, `schemas.py` and `board.py`. `change_stage` takes the person and passes them on. A move within a column changes only positions.
- `backend/accountable/activities/router.py`, `service.py` and `schemas.py`. `add_stage_change` takes the person, and timeline items include who added and last changed them.
- `backend/tests/test_organizations.py`, `test_contacts.py`, `test_deals.py`, `test_move.py` and `test_activities.py`: the new fields, with the existing checks kept. `test_dashboard.py`, `test_pipeline.py` and `test_stages.py` should pass unchanged, since they go through the signed-in client. If they don't, they're Part B's to fix.

### Part C: search

New:
- `backend/accountable/search/__init__.py`, `router.py`, `service.py` and `schemas.py` (`search.md`):
  - one query per group: names starting with the text first, then name, then id, up to 5
  - a count for each group's total
- `backend/tests/test_search.py`: the rules, plus one search test with 5,000 rows marked `speed`.
- `frontend/src/features/search/SearchBox.tsx`, `SearchBox.test.tsx`, `api.ts`, `fixtures.ts` and `search.css`:
  - Mantine's `Combobox` with groups
  - `useDebouncedValue` for the quarter-second delay
  - TanStack Query with `placeholderData: keepPreviousData`, so the last matches stay while new ones load
- `e2e/search.spec.ts`

Changed:
- `backend/accountable/listing.py`: `_escape_like` becomes `escape_like`, so search can build its "starts with" pattern with the same escaping. The escape character changes too if R4 calls for it.

### Part D: frontend shell (sign-in, session, top bar, user menu, themes) and the end-to-end setup

New:
- **Sign-in:**
  - `frontend/src/features/auth/AuthGate.tsx` and `AuthGate.test.tsx`: loads `/api/auth/config`, starts the matching session and calls `configureAuth`. It shows the sign-in screen or the app, keeping the address.
  - `SignInScreen.tsx` and `SignInScreen.test.tsx`: the email and password form in Supabase mode, and "Sign in as" with the teammates in local mode.
- **The two sessions:**
  - `session.ts` and `session.test.ts`: one interface over both: `getToken`, `signIn`, `signOut` and `onChange`.
  - `standInSession.ts`: the stand-in's token in local storage. Signing out in one tab signs out the others, through the `storage` event.
  - `supabaseSession.ts` and `supabaseSession.test.ts`: `@supabase/supabase-js`, imported dynamically and only in Supabase mode, for Auth only (R12). The tests mock Supabase Auth's endpoints with MSW.
- **The menu, phase 3:**
  - `UserMenu.tsx` and `UserMenu.test.tsx`
  - `ThemeChoice.tsx` and `ThemeChoice.test.tsx`
  - `initials.ts` and `initials.test.ts`
- `api.ts`, `fixtures.ts` and `auth.css`, for the auth feature.
- `frontend/src/components/TopBar.tsx` and `TopBar.test.tsx`: the search box on the left and the menu on the right, on the page background.
- **End-to-end:**
  - `e2e/auth.setup.ts`: a setup project that signs in as Alex Rivera on the screen and saves the session.
  - `e2e/sign-in.spec.ts` and `e2e/themes.spec.ts`

Changed:
- **The API client and keys:**
  - `frontend/src/api/client.ts` and `client.test.ts`: the token on every request, 401 handling, the token check's 503 shown with its own message and the session kept, and the new unreachable message ("Check your connection").
  - `frontend/src/api/keys.ts` and `keys.test.ts`: `authConfig`, `me` and `search`. Every change refreshes `search`.
  - `frontend/src/components/ServerUnreachable.tsx` and `ServerUnreachable.test.tsx`: an optional `error`, so a page whose data load got the token check's 503 shows "Can't reach the sign-in service. Try again." (`users.md`, "Backend"). Its callers outside Part E pass the query's error: `components/DataTable.tsx`, `features/activities/Timeline.tsx`, `features/dashboard/DashboardPage.tsx` and `features/pipeline/PipelinePage.tsx`. Part E's three record pages pass theirs.
- **The app and layout:**
  - `frontend/src/App.tsx` and `App.test.tsx`: the routes inside `AuthGate`.
  - `frontend/src/main.test.tsx`: starts signed in from a saved session, and gets under a second (it takes 3.8 s today).
  - `frontend/src/components/AppLayout.tsx` and `layout.css`: the top bar above the page.
  - `frontend/src/components/Sidebar.tsx` and `Sidebar.test.tsx`: the "Dark mode" switch goes.
- **Themes:**
  - `frontend/src/theme/theme.ts` and `theme.test.tsx`: the switch's styles go, and the theme choice's segmented control and the initials button get theirs.
  - `frontend/src/theme/tokens.ts` and `tokens.test.ts`: the switch's comment goes, and any token the initials button and theme choice need is added.
  - `frontend/src/theme/global.css`
  - `frontend/index.html` and `frontend/src/theme/colorSchemeScript.test.ts`: `auto` reads `prefers-color-scheme`.
- **Test helpers:** `frontend/src/test/handlers.ts` (default handlers for the local-mode config and `/api/me`), `test/setup.ts` and `test/render.tsx`.
- **Dependencies:** `frontend/package.json` and `package-lock.json`, for `@supabase/supabase-js`.
- **End-to-end:**
  - `e2e/playwright.config.ts`: the backend in local mode, the setup project, and `storageState` for the other projects.
  - `e2e/fixtures.ts`: `request` sends the saved session's token, and `signedOut` is added.
  - `e2e/helpers.ts`: `TEAMMATES` and `Api.as`.
  - `e2e/errors.spec.ts`: the new message.
  - The other existing specs, if the top bar or signing in breaks them.

Removed:
- `e2e/dark-mode.spec.ts`: its tests move into `themes.spec.ts`.

### Part E: frontend, who added and changed each record

New:
- `frontend/src/components/AddedChanged.tsx` and `AddedChanged.test.tsx`
- `e2e/who-changed.spec.ts`

Changed. The new fields go on the single-record and timeline types only, so the board's and the dashboard's fixtures don't change:
- `frontend/src/features/organizations/OrganizationPage.tsx`, `OrganizationPage.test.tsx`, `api.ts` and `fixtures.ts`
- `frontend/src/features/contacts/ContactPage.tsx`, `ContactPage.test.tsx`, `api.ts` and `fixtures.ts`
- `frontend/src/features/deals/DealPage.tsx`, `DealPage.test.tsx`, `api.ts` and `fixtures.ts`
- `frontend/src/features/activities/TimelineEntry.tsx`, `Timeline.test.tsx`, `api.ts`, `fixtures.ts` and `timeline.css`

### Part F: the one-second rule for the frontend's unit tests

Changed:
- `frontend/vite.config.ts`:
  - `testTimeout` of 1,000 ms, or 5,000 ms when `CI` is set
  - `@supabase/supabase-js` added to `optimizeDeps.include`, for Part D
- **The slow test files outside Parts D and E,** made to run under a second each:
  - `frontend/src/components/DataTable.test.tsx` and `RecordSelect.test.tsx`
  - `frontend/src/features/organizations/OrganizationsPage.test.tsx` and `OrganizationForm.test.tsx`
  - `frontend/src/features/contacts/ContactsPage.test.tsx`
  - `frontend/src/features/deals/DealsPage.test.tsx` and `DealForm.test.tsx`
  - `frontend/src/features/activities/ActivityForm.test.tsx`
  - any other file a timed full run finds over a second, if it isn't Part D's or E's. Their owners make their own files fast.

### Part G: docs and the ui-check subagent

Changed:
- `.claude/agents/ui-check.md`: signs in as a made-up teammate on the local copy, and sets the theme through the menu. It checks the sign-in screen, the user menu and the search dropdown in both modes, and puts the theme back as it found it.
- `docs/STATUS.md`: at the end of each phase.
- `docs/TECH_STACK.md`: Supabase and Render are no longer "later", and SQLite is only for the local copy and the tests.
- `docs/spec.md` and the area files in `docs/specs/`, wherever the build differs from them.

### New dependencies, and why

The intent allows none unless the plan makes the case. Each of these does a job that would otherwise be hand-written security or database code:

- **Alembic** (backend): the spec has migrations run at start, on SQLite and Postgres alike. Alembic is SQLAlchemy's own migration tool, works from the one `MetaData`, and has the batch mode SQLite needs to change a table.
- **psycopg[binary]** (backend): SQLAlchemy needs a driver to reach Postgres, and there's none today. psycopg 3 is the maintained one, and its binary build installs without a compiler, on Windows and on Render.
- **pyjwt[crypto]** (backend): checks Supabase's ES256 tokens against its public keys, with `PyJWKClient` to fetch and keep them, and signs the stand-in's tokens. Writing signature checks by hand is exactly what not to do. `[crypto]` brings `cryptography`.
- **@supabase/supabase-js** (frontend): signs in with a password, keeps and renews the session, and signs out, across tabs. Doing that by hand means writing token refresh and rotation, which `docs/TECH_STACK.md` steers away from. It's loaded only in Supabase mode.

Not added: `pytest-timeout` (a conftest hook does the job), `cross-env` (`accountable.local` sets the mode instead), and `python-dotenv` (`uv run --env-file` reads `.env`).

## Order of work

Each phase ends with:
- `npm run check` passing
- Part G updating `docs/STATUS.md`
- a commit

Within a phase, the steps marked "side by side" can go to separate agents at once, using the names under "What the parts agree on".

### Phase 1: sign-in and the database

1. **A: modes, database and migrations.**
   - `settings.py`, `db.py`, `tables.py`, `migrate.py`, the migrations, `seed.py` and `local.py`
   - `main.py`: start-up, with the auth router and `PERSON` on the feature routers
   - `pyproject.toml` and the root `package.json` (`dev:api`, `test:api`, `test:speed`, `test`)
   - `conftest.py`, with the template file, the signed-in clients and the time-limit hook
   - Tests B1 to B3.
2. **B, side by side with step 1: auth and who changed each record.**
   - `auth/` and the four features' routers, services and schemas
   - Tests B4 to B7.
   - Steps 1 and 2 meet at `conftest.py`'s sign-in and `main.py`'s wiring. Run the backend tests once both are in.
3. **D, side by side with steps 1 and 2: the frontend's sign-in.**
   - `client.ts`, the auth feature without the menu, `App.tsx`, the test helpers, `main.test.tsx` and `App.test.tsx`
   - `@supabase/supabase-js`
   - Then the end-to-end setup: `playwright.config.ts`, `auth.setup.ts`, `fixtures.ts`, `helpers.ts`, `sign-in.spec.ts` (signed out and signing in) and `errors.spec.ts`.
   - The unit tests use MSW, so they don't wait for the backend. The end-to-end tests run once steps 1 and 2 are in.
   - Tests F1 to F4 and F10, and E1, E2 (up to signing in) and E6.
4. **E, side by side with step 3: who added and changed each record, on screen.**
   - `AddedChanged`, the three record pages, the timeline entry, their types and fixtures
   - `who-changed.spec.ts`
   - Tests F9 and E3.
5. **F, side by side with steps 1 to 4: the one-second rule.**
   - `vite.config.ts`
   - The slow test files, timed with a full run before and after.
   - Test F11.
6. **A: running the team's Accountable.**
   - `web.py`, `scripts/start.mjs`, `npm start`, `render.yaml` (`frankfurt`, `TZ=UTC`) and `.env.example`
   - Test B9.
7. **By hand: M1 and M2.**
   - `npm start` against Supabase, signing in with a real account
   - then the Supabase MCP server's checks
   - This is criterion 6. Fix what it finds before phase 2.
8. **G:** `docs/STATUS.md`.

### Phase 2: search

1. **C: the backend.** `search/` and `listing.py`. Tests B8 and S1's search test.
2. **A:** `main.py` includes the search router.
3. **C, side by side with step 1: the frontend.**
   - `features/search/` and `search.spec.ts`
   - Tests F6 and E4.
4. **D: the top bar.**
   - `TopBar.tsx` with the search box, `AppLayout.tsx`, `layout.css`, and `keys.ts`' `search` key with its refreshes
   - Test F5's top-bar part.
5. **G:** `docs/STATUS.md`.

### Phase 3: the user menu

1. **D: the menu and themes.**
   - `initials.ts`, `ThemeChoice.tsx`, `UserMenu.tsx` and Sign out
   - the menu in `TopBar.tsx`
   - the switch removed from `Sidebar.tsx`
   - `theme.ts`, `tokens.ts`, `global.css`, and `index.html`'s script for `auto`
   - `themes.spec.ts`, replacing `dark-mode.spec.ts`, and signing out in `sign-in.spec.ts`
   - Tests F5, F7 and F8, and E2 (signing out) and E5.
2. **G:** `ui-check.md` and `docs/STATUS.md`.

### Finishing

1. By hand: M1 to M4.
2. G: the spec and `docs/TECH_STACK.md` wherever the build differs, and STATUS's "Where the code differs from the plan".
3. Deploying to Render, and the first deploy's check, come at the Deploy stage, after the review and the merge, so they're not in this plan's phases.

## Risks

**R1. Render's region can't change once the service exists.**
The Supabase project is in `eu-west-1` (Ireland), so the service goes in `frankfurt`, the nearest of Render's five regions. The team's time zone is UTC, so `TZ=UTC`.

*Mitigation:* both values are in `deployment.md` and in `render.yaml` from the first deploy. The region is the one Render setting `npm start` can't check, so M2's timings are taken from this computer, which isn't in Frankfurt.

**R2. Upgrading a SQLite file can quietly empty links.**
To add a column, Alembic's batch mode copies a table, drops the old one and renames the copy. With `foreign_keys=ON`, dropping `organizations` sets every contact's and deal's `organization_id` to empty, and the same goes for contacts and deals.

*Mitigation:*
- `env.py` turns foreign keys off for SQLite migrations, before the transaction starts, since SQLite ignores the setting inside one.
- It runs `PRAGMA foreign_key_check` before committing.
- B2 upgrades a file from before migrations and checks that every link is still there.

**R3. A failed first start may leave half a database on SQLite.**
Python's `sqlite3` can commit table changes on its own outside SQLAlchemy's transaction, which would break "a first start that fails partway leaves nothing behind" (`sample-data.md`).

*Mitigation:* B2 makes the first seed fail on purpose and checks the file is left empty. If it isn't, the migration connection uses SQLAlchemy's documented recipe for real transactions with pysqlite. On Postgres, Alembic runs table changes inside the transaction anyway.

**R4. Postgres only gets checked by hand.**
No automated test reaches Postgres, since CI has no secrets. Known differences to watch:
- boolean defaults: `server_default="0"` must stay a quoted string, which Postgres reads as false
- the backslash in `ESCAPE '\'`, which depends on `standard_conforming_strings`
- naive UTC times in `timestamp` columns
- the sequences behind integer ids

*Mitigation:*
- B2 renders every migration as Postgres SQL in Alembic's offline mode, which catches SQL that Postgres's dialect can't produce, and checks row-level security on every table.
- M2 on `npm start`: searching for "50%" and for "_", ticking a follow-up, a stage change by drag, and a delete.
- If the escape character misbehaves, `listing.py` switches to `/`.

**R5. Unit test speed.**
- **Backend:** running the migrations for every test would add about 50 to 200 ms each. *Mitigation:* a template file migrated once and copied per test, and Alembic's scripts loaded once per process.
- **Frontend:** importing supabase-js into every test of the app would slow them. *Mitigation:* a dynamic import, only in Supabase mode.
- **Flaky limits:** a 1-second limit can catch a test that runs near it in a busy parallel run. *Mitigation:* aim for under half a second, and judge the timings from a full run, not one file at a time.

**R6. The stand-in sign-in could reach Render.**

*Mitigation:*
- Supabase mode is the default, and local mode has to be asked for.
- Local mode refuses to start where `RENDER` is set.
- The stand-in route isn't registered in Supabase mode.
- B1 and B5 check all three.

**R7. A route added later could be left open.**

*Mitigation:* `main.py` puts `PERSON` on each feature router as it includes it, and B5 walks every route the app has and checks it refuses without a token. The route list is read from the app, so a new route is checked without anyone adding it to the test.

**R8. Details of the token check.**
- algorithm confusion
- clocks a few seconds apart
- Supabase's keys being out of reach, which would make every request a 401 and sign everyone out

*Mitigation:*
- Each key is checked only with its own algorithm, ES256.
- A 30-second leeway on expiry.
- When the keys can't be fetched, the answer is 503 "Can't reach the sign-in service. Try again." rather than 401, so the browser keeps the session (`users.md`, "Backend").

**R9. Saving people can collide.**
The same new person's first two requests at once could both insert them into `users`.

*Mitigation:* an insert with `on_conflict_do_update`. SQLAlchemy's SQLite and Postgres dialects both have it with the same arguments, and the dialect is picked from the connection.

**R10. Supabase's pooler and Render's free plan.**
- The pooler closes idle connections.
- The free plan caps the pooler's connections.
- A sleeping service wakes, then runs the migrations, before it answers.

*Mitigation:* `pool_pre_ping`, a pool of 5 with no overflow, and migrations that do nothing when the database is up to date.

**R11. Render's build is only tried at Deploy.**
- Node.js in Render's Python environment
- uv on Render
- the frontend's devDependencies needed for `vite build`

*Mitigation:*
- The build installs uv with pip, then `uv sync --frozen --no-dev` and `npm ci`, then builds the frontend.
- The start command uses the project's `.venv`.
- `npm start` runs the same app and start-up locally. If Render's Python environment lacks Node.js, the fallback is the Node runtime with uv installed by the build command. `deployment.md` is updated to match.

**R12. supabase-js could talk to the internet in local mode.**

*Mitigation:* it's created only in Supabase mode, from `/api/auth/config`'s URL and key. The end-to-end rule against any host other than 127.0.0.1 shows that local mode never loads it. It uses its own storage key.

**R13. Sessions across tabs, and 401 loops.**

*Mitigation:*
- On a 401, the client asks the session for a fresh token once (supabase-js renews it if it can). It signs out only if the retry fails too.
- The stand-in follows other tabs through the `storage` event, and supabase-js has its own.
- F2 and E2 cover both.

**R14. The end-to-end setup.**
- Specs that call the API directly need the token.
- Theme tests read local storage, which the saved session also uses.

*Mitigation:*
- `fixtures.ts` gives `request` the saved session's token.
- The saved session holds only the session key, so the theme tests start with no theme.
- `signedOut` gives a test an empty browser.

**R15. gitleaks may flag the new files.**
This covers the placeholders in `.env.example`, and keys or tokens in tests.

*Mitigation:*
- Placeholders that are plainly placeholders, such as `your-project-ref` and `your-publishable-key`.
- Test keys and tokens made at run time and never written to a file.
- `npm run secrets` runs in every phase's check.

**R16. Theme values saved by the old switch.**
`light` and `dark` saved by the old switch must keep working, and `auto` must now count.

*Mitigation:* `colorSchemeScript.test.ts` covers each saved value. Its current test that `auto` gives light changes, since `auto` now follows the device.

**R17. Local files from earlier branches.**
A file is treated as "from before migrations" when it has `organizations` but no `alembic_version`. A file without both is new.

*Mitigation:* B2 covers both.

**R18. Hub files touched by several phases.**
`main.py`, `conftest.py`, `App.tsx`, `TopBar.tsx`, `keys.ts` and the end-to-end setup each get work in more than one phase.

*Mitigation:* each hub has one owning part, and the names other parts use are fixed above. If an agent needs a new name, the plan is updated first.

**R19. Speed on Render isn't measured.**
The spec sets targets only for the local copy (`deployment.md`, "Speed").

*Mitigation:* M2 notes how long the dashboard and a table search take on `npm start` against Supabase, as a baseline for Render.

## Proof

Each test is listed with the success criteria it proves (C1 to C7, from the intent). All unit tests run under a second each (five on CI), except the speed tests, which run on their own.

### Backend unit tests (pytest)

- **B1 Modes and settings** (`test_settings.py`, C1 and C7):
  - With no mode set, the backend is in Supabase mode, and without the three settings it stops with a message naming the missing ones.
  - Local mode, with all three set to made-up values, still uses the SQLite file and the stand-in. No socket is opened: the test makes socket calls fail.
  - Local mode refuses to start with `RENDER` set.
  - `DATABASE_URL` becomes `postgresql+psycopg://`, and the Postgres engine has a pool of 5 with pre-ping. It's made without connecting.
- **B2 Migrations** (`test_migrations.py`, C3 and C6):
  - A new file brought up to date matches `tables.py`, with Alembic's `compare_metadata` finding no differences.
  - A file made with the tables as they were before this change is brought up to date with every row and link kept (R2), and its records credited to "Sample data migration".
  - The migrations render as Postgres SQL in offline mode, and that SQL turns on row-level security for every table, `alembic_version` and `users` included.
  - A new database gets the sample data on its first start. An existing one doesn't, even after every record is deleted.
  - A first start whose seed fails leaves the file without tables (R3).
- **B3 Sample data and reset** (`test_seed.py` and `test_reset.py`, C3 and C7):
  - The counts are as before, and "Sample data migration" added and last changed every record, the stage-change entries included.
  - The reset empties `users` and adds the person back.
  - The seed runs in local mode even with `DATABASE_URL` set.
  - The existing reset-while-open test still passes.
- **B4 The token check** (`test_tokens.py`, C2):
  - Each of these gets 401 with "Sign in to continue.": no header, not Bearer, a malformed token, an expired one (past the 30-second leeway), one signed with another key, the wrong audience, and an unknown key id.
  - A good token gives the person, and the name falls back to the email.
  - **Supabase mode:** the test makes an EC key, serves it to `PyJWKClient` through a stubbed fetch, and checks a token signed with it. An unknown key id triggers at most one new fetch a minute, and keys out of reach give 503 (R8). Nothing reaches the network.
- **B5 Every route refuses** (`test_auth.py`, C2):
  - Walking every `/api` route the app has, each answers 401 without a token, except `/api/health`, `/api/auth/config` and `/api/auth/stand-in`.
  - **The config:** gives the URL and key only in Supabase mode, and the teammates only in local mode.
  - **The stand-in:** refuses an unknown teammate, and doesn't exist in Supabase mode.
  - **`/api/me`:** gives the person.
  - A `created_by` sent in a request body is ignored, so the person comes from the token.
- **B6 Who changed each record** (`test_who_changed.py`, C3):
  - For an organization, contact, deal and activity, adding one makes the person both who added it and who last changed it. Another teammate's edit changes only the last changer.
  - A stage change, by PATCH and by move, credits the mover on the deal and on the stage-change entry. On Won, it also credits them on the contact who becomes a customer.
  - A move within a column changes nothing.
  - Marking a follow-up done and not done credits the person.
  - Deleting an organization leaves its contacts' last changer as it was.
  - A teammate's new name shows on their records after their next change.
- **B7 Everything works as before** (C2): every existing test in `test_organizations.py`, `test_contacts.py`, `test_deals.py`, `test_move.py`, `test_activities.py`, `test_dashboard.py`, `test_pipeline.py` and `test_stages.py` passes through the signed-in client, with the new fields in the responses.
- **B8 Search** (`test_search.py`, C4):
  - Part of a name in any case finds each kind: "cme", "ACME" and "acme" all find Acme.
  - `%` and `_` are plain characters.
  - Names that start with the text come first, then A to Z, then by id.
  - Up to 5 a group, with the right totals.
  - An empty `q` gives three empty groups, and each item has its detail fields.
  - Signed out, it's a 401.
- **B9 The built frontend** (`test_web.py`, C6), with a temporary `dist` folder:
  - A file is served as it is, and `/deals/12` gets `index.html`.
  - An unknown `/api` path is a JSON 404.
  - `index.html` isn't cached, and hashed files are cached for a year.
  - Nothing is served in local mode.

### Speed tests (pytest `-m speed`, in `npm test` only)

- **S1:** with 5,000 records in each table, the tables' search, sorting and paging, and `/api/search`, each answer within one second, and the dashboard within two. These limits are twice the targets.

### Frontend unit tests (Vitest)

- **F1 The API client** (`client.test.ts`, C2):
  - Every request carries the token.
  - A 401 becomes a `'signed-out'` error, calls `onUnauthorized` once after one retry with a fresh token, and doesn't loop.
  - A 503 from the token check shows "Can't reach the sign-in service. Try again." and keeps the session.
  - The unreachable message is the new one.
- **F2 Sessions** (`session.test.ts` and `supabaseSession.test.ts`, C2 and C7). Supabase Auth's endpoints are mocked by MSW.
  - **The stand-in:** keeps its token. A `storage` event from another tab signs it out.
  - **Supabase:** signs in. Wrong credentials give "Wrong email or password.", and a network failure gives the "Can't reach the sign-in service" message.
  - **Signing out:** ends the session.
  - **Local mode:** supabase-js is never loaded.
- **F3 The gate** (`AuthGate.test.tsx`, C2):
  - Signed out, any address shows the sign-in screen, and keeps the address.
  - After signing in, it shows that page.
  - A 401 shows the sign-in screen again.
  - Signing out empties TanStack Query's cache.
- **F4 The sign-in screen** (`SignInScreen.test.tsx`, C2):
  - "Enter your email" and "Enter your password", with "Sign in" disabled while signing in.
  - Its text, and the "No account?" line.
  - In local mode, the three teammates, and the "Local copy with sample data" line.
- **F5 Layout** (`TopBar.test.tsx` and `Sidebar.test.tsx`): the top bar holds the search box and the initials button. The sidebar has the five sections and no switch.
- **F6 The search box** (`SearchBox.test.tsx`, C4):
  - Nothing is asked for until a quarter of a second after typing stops (fake timers).
  - The groups come in order, under their headings, and an empty group is left out.
  - Each match has its detail line.
  - "See all contacts matching …" opens `/contacts?q=…`, and no matches gives `No matches for "…"`.
  - The last matches stay while new ones load.
  - The arrow keys move across the groups, Enter and a click open a match, and opening one clears the box.
  - Esc closes the dropdown and keeps the text.
  - The combobox and listbox roles are there.
- **F7 The menu** (`UserMenu.test.tsx` and `initials.test.ts`, C5):
  - The initials button is labelled with the name, and opens on the name, the email, the theme choice and Sign out.
  - **Initials:** Alex Rivera is AR, a one-word name gives one letter, an email gives its first letter, and extra spaces are ignored.
- **F8 Themes** (`ThemeChoice.test.tsx`, `colorSchemeScript.test.ts`, `theme.test.tsx` and `tokens.test.ts`, C5):
  - **The choice:** Light, Dark and System set `light`, `dark` and `auto` and mark the current one. With System, a change of the mocked `matchMedia` changes the mode.
  - **The inline script:** `auto` with a dark device gives dark and with a light one gives light. `light` and `dark` work as before, anything else gives light, and blocked storage gives light.
  - **The styles:** the segmented control and the initials button use their tokens in both modes.
- **F9 Who added and changed** (`AddedChanged.test.tsx`, `OrganizationPage.test.tsx`, `ContactPage.test.tsx`, `DealPage.test.tsx` and `Timeline.test.tsx`, C3):
  - Each record page ends with "Added by …, Dec 11, 2026" and "Last changed by …, Dec 15, 2026".
  - Each timeline entry has "Added by … · Last changed by …", and a stage-change entry names the mover.
- **F10 The app starts** (`main.test.tsx` and `App.test.tsx`, C2): with a saved session, the app opens on the address's page. Every route sits behind the gate.
- **F11 The one-second rule** (C1): the full run passes with Vitest's 1,000 ms limit. Its timings are compared before and after Part F's work.

### End-to-end tests (Playwright)

Every test fails on a request to any host other than 127.0.0.1, so the whole run proves the tests never touch Supabase (C1 and C7).

- **E1 Setup** (`auth.setup.ts`): signs in as Alex Rivera on the sign-in screen and saves the session for the other tests.
- **E2 Signing in and out** (`sign-in.spec.ts`, C2):
  - **Signed out:** `/`, `/organizations`, `/contacts/1`, `/deals`, `/pipeline` and `/no-such-page` all show the sign-in screen. A request to `/api/organizations` without a token gets 401, a problem the test allows.
  - **Signing in:** as Jordan Lee from `/deals` lands on Deals, and the menu shows Jordan Lee.
  - **Signing out** (phase 3): shows the sign-in screen. Back doesn't bring the data back, and a second tab of the same browser shows the sign-in screen too.
- **E3 Who changed it** (`who-changed.spec.ts`, C3):
  - Alex adds an organization, a contact, a deal and an activity, and Jordan edits each through `Api.as`.
  - Each page shows "Added by Alex Rivera" and "Last changed by Jordan Lee", with today's date.
  - Jordan drags the deal to another column, and its stage-change entry says "Added by Jordan Lee".
- **E4 Search** (`search.spec.ts`, C4):
  - Part of a name, in a different case, finds a new organization, contact and deal. Each one opens by click and by the arrow keys and Enter.
  - "See all" opens the table with the search filled in.
  - Text that matches nothing says so.
- **E5 Themes** (`themes.spec.ts`, C5):
  - A new browser opens in Light, even with the device set to dark.
  - Picking Dark makes the page, a panel and the pipeline dark, and a reload keeps it. Picking Light, a reload keeps that too.
  - With System picked, `page.emulateMedia` switching the device both ways changes the page without a reload.
  - With the app's script blocked: with Dark saved, or System saved and a dark device, the page is already dark, the sign-in screen included.
  - In dark mode, the revenue line, the Add deal dialog and the "Deal added" message have their dark colors.
- **E6 Everything works as before** (C2): every existing spec passes signed in, through the saved session: `activities`, `app`, `contacts`, `dashboard`, `deals`, `organizations`, `pipeline`, `reset`, and `errors` with its new message.

### By hand

- **M1 (C1):** `npm run check` passes on this computer, where `.env` holds the real settings. CI passing on the branch shows it also passes without them.
- **M2 (C6):**
  - `npm start` starts against Supabase, runs the migrations and loads the sample data.
  - Signing in with a real account works.
  - Every page works, including:
    - a search for "50%" and for "_"
    - a stage change by drag
    - a follow-up ticked
    - a delete
    - "Added by" showing the account's display name, or its email if it has none
  - A restart doesn't load the sample data again.
  - Then, through the read-only Supabase MCP server:
    - every table is listed with row-level security on, `alembic_version` and `users` included
    - the counts are 20, 60, 80 and 250 plus what M2 added
    - `created_by` is the sample-data person on the sample records, and the account's id on the new ones
    - Supabase's security advisor reports no table without row-level security
  - Note the time of the dashboard and of a table search (R19).
- **M3 (C7):** `npm run dev` opens the sign-in screen with the three teammates, and works with every network request going to 127.0.0.1 only, as the browser's network panel shows.
- **M4:** ui-check runs on the local copy, in both modes, and finds nothing off-brand or broken on the sign-in screen, the top bar, the search dropdown, the user menu, or the record pages and timelines with their new lines.

### Success criteria and their proof

| Criterion | Proved by |
|---|---|
| 1. `npm run check` passes and never touches Supabase, with or without `.env`'s settings | B1, F11, the end-to-end host rule, M1, CI |
| 2. Signed out, every page shows sign-in and every API route refuses; signed in, everything works as before | B4, B5, B7, F1 to F4, F10, E2, E6 |
| 3. Every record and activity shows who added it and who last changed it | B2, B3, B6, F9, E3 |
| 4. Search finds an organization, a contact and a deal by part of a name, in any case | B8, F6, E4 |
| 5. The theme is remembered, System follows the device, a new browser opens in Light | F7, F8, E5 |
| 6. The built app runs here the way Render runs it, signed in against Supabase | B2, B9, M2 |
| 7. `npm run dev` runs on the local SQLite file with the stand-in and never touches Supabase | B1, B3, F2, the end-to-end host rule, M3 |
