# Architecture

Part of the spec. Read `docs/spec.md` first: it has the summary and the index of area files. This file covers how Accountable is built as a whole. Each area's own tables, endpoints and design points are in its area file. The stack is in `docs/TECH_STACK.md`.

## Servers

```
Browser: the React app
    |  JSON over HTTP, /api/...
Vite dev server, port 5173  --proxies /api-->  FastAPI on uvicorn, port 8000  -->  SQLite file
```

- `npm run dev` first runs `scripts/ensure-installed.mjs`, which uses only what comes with Node.js. It runs `npm install` if `node_modules` is missing, or if `package.json`, `frontend/package.json` or `package-lock.json` has changed since the last install, and does nothing otherwise. The Python packages are installed by `uv run` the same way.
- `npm run dev` then uses `concurrently` to start uvicorn (through `uv run`) and Vite. Both listen only on 127.0.0.1. Vite opens the browser only once the API answers, and if either server can't start, both stop.
- Vite passes `/api` requests on to the backend, so the frontend and the API share one address and no CORS setup is needed.
- The database file is `data/accountable.db` at the repo root. The `*.db` rule in `.gitignore` already keeps it out of git. The environment variable `ACCOUNTABLE_DB_PATH` points the app at another file, and the tests use it.

## Repo layout

```
package.json              root npm scripts; workspaces: ["frontend"]
pyproject.toml, uv.lock   the Python project; installs the package `accountable` in editable mode;
                          settings for ruff, ty and coverage
eslint.config.js          ESLint's rules
.prettierrc.json          Prettier's settings; .prettierignore lists what it leaves alone
lefthook.yml              the git pre-commit hook; `npm install` installs it
.github/workflows/ci.yml  GitHub Actions: gitleaks, then `npm run check:quick`, on every push to any branch
.claude/
  settings.json           Claude Code's permissions and hooks
  hooks/                  protect-env.mjs blocks edits to .env; check-on-stop.mjs runs
                          `npm run check:quick` when the agent finishes a turn;
                          reviewer-read-only.mjs lets the reviewer subagent run only commands that read
  agents/                 the two subagents: reviewer.md and ui-check.md (development.md)
scripts/
  ensure-installed.mjs    installs the libraries before `npm run dev` if they're missing or out of date
  gitleaks.mjs            downloads gitleaks once, then scans the history and the files on disk
backend/
  accountable/
    main.py               FastAPI app: routers, and on start: create tables, seed if the database is new
    db.py                 engine, connections, SQLite settings, one transaction per request
    tables.py             SQLAlchemy Core table definitions
    errors.py             the errors services raise, sent as 404, 409 or 422
    fields.py             shared field types and their checks, with errors in plain words
    stages.py             stage order, usual probabilities, open/closed
    clock.py              today() and now(), replaced in tests
    listing.py            search, sort and paging for the tables
    seed.py               sample data; `uv run python -m accountable.seed`
    organizations/        router.py, service.py, schemas.py
    contacts/             the same
    deals/                the same, plus board.py for card order and the pipeline
    activities/           the same
    dashboard/            the same
  tests/
frontend/
  src/
    api/                  fetch client, query client and query keys
    components/           what several features share: layout, DataTable, FormDialog, RecordLayout,
                          ConfirmDelete, ChartTip, badges, ...
    features/             organizations, contacts, deals, activities, pipeline, dashboard;
                          each with its pages, forms and api.ts
    lib/                  format.ts (money, dates, percent), stages.ts, deleteMessage.ts, forms.ts, notify.ts
    theme/                Mantine theme, the color tokens for both modes, fonts
    test/                 test setup, the MSW server and a render helper
e2e/
  playwright.config.ts
  fixtures.ts, helpers.ts
  *.spec.ts
```

**How the code is organized**

The code is grouped by feature, so a later area such as invoices becomes a new folder beside the others, and the shared files don't grow with it. These rules keep it that way:

- **Backend:**
  1. Routers only read the request and shape the response. The rules in the area files live in each feature's `service.py`.
  2. Service functions take a connection and plain values, and know nothing about HTTP. The seed, the tests, and later jobs or importers can all call them directly.
  3. Any service can query any table. When a change in one feature applies a rule that belongs to another, it calls that feature's service, so each rule is written once. For example, changing a deal's stage calls `contacts.service.make_customer` and `activities.service.add_stage_change`.
  4. Imports go one way, so there are no import loops. The dashboard can use any feature, and reuses the expected-revenue expression from deals. Deals can use contacts and activities. Organizations, contacts and activities don't import other features.
- **Frontend:**
  5. Each folder in `features/` holds one section's pages, forms and `api.ts`. `components/` holds only what several features share.
  6. A feature can use another feature's components. For example, the contact page uses the activities timeline, and the dashboard uses the pipeline strip.
- **Both sides:**
  7. No base classes, generic CRUD, repository layer or dependency-injection framework. Each service writes its SQLAlchemy Core queries directly. `listing.py` is the only shared query helper, because the three tables need the same search, sort and paging rules.
  8. No `index.ts` or `__init__.py` files that only re-export.

**Left out until there's a need for it:**

- A top-level split such as `crm/` and `erp/`. Organizations and contacts will be shared by sales and by invoicing, so the split isn't clear yet.
- API versioning (`/api/v1`). The frontend is the only client.
- TypeScript types generated from FastAPI's OpenAPI schema. Six features are few enough to type by hand, and the end-to-end tests catch any mismatch.
- One table file per feature. The tables link to each other, and Alembic will want a single `MetaData` later.

## Data model

The tables are defined in SQLAlchemy Core, in `tables.py`, on one `MetaData`.
- Ids are integers.
- Foreign keys are enforced.
- Times are stored in UTC as ISO 8601.
- Dates are stored as `YYYY-MM-DD`.
- On start, the app creates any tables that are missing. There's no migration tool yet.

Each table, with its indexes, is in its area file: `organizations.md`, `contacts.md`, `deals.md` and `activities.md`.

**Deleting:** a delete first removes the activities logged on the record. The foreign keys then empty the remaining links. Each delete runs in a single transaction.

## API

Every endpoint is under `/api`, sends and receives JSON, and uses snake_case names. Each area's endpoints are in its area file.

**Errors** use FastAPI's `{"detail": ...}` shape:
- 404 when a record doesn't exist.
- 422 when validation fails, with one error per field, so the form can show each error under its field.
- 409 when someone tries to edit or delete a stage-change entry.

**List endpoints** take:
- `q`: the search text
- `sort`: a column from a fixed list
- `order`: `asc` or `desc`
- `page`: starting at 1
- `page_size`: 25, 50 or 100

They return `{items, total, page, page_size}`. Rows with an empty sort value go last, and ties are broken by id, so paging never skips or repeats a row.

| Method | Path | Notes |
|---|---|---|
| GET | `/api/health` | Lets the test runner know the server is up |

## Backend design

- **Routers and services:** routers only read requests and shape responses. The rules in the area files live in each feature's `service.py`, which knows nothing about HTTP. How deals handle stage changes is in `deals.md`.
- **Transactions:** each request that changes data runs in a single transaction, which commits before the response goes out. FastAPI would otherwise commit only after the response was sent, and a request made straight after a save could miss it.
- **SQLite settings,** on every connection: `foreign_keys=ON`, `journal_mode=WAL` and `busy_timeout=5000`, so a reset can run while the app is reading.
- **Validation:** Pydantic does it, with the shared field types in `fields.py`. Text is trimmed, an empty optional field is stored as empty, not as a blank string, and errors are in plain words. An update passes on only the fields that were sent (`model_dump(exclude_unset=True)`). In an update model, a field that can't be empty has pydantic's `MISSING` as its default, so it can be left out but not sent as `null`.
- **Search:** case-insensitive, with SQLAlchemy's `ilike`. `%` and `_` in the search text are treated as plain characters.
- **Sorting:** each sort key maps to a fixed column or expression. Anything else is rejected.
- **Rounding:** in `deals.md`.
- **Portable SQL:** no SQLite-only SQL, so the move to Postgres stays open ("Later", below). The dashboard works out the 12 month boundaries in Python and groups with a `CASE` expression on the close date, not SQLite's `strftime`. Dates and times use SQLAlchemy's `Date` and `DateTime` types. There's no `text()` SQL.
- **The clock:** `clock.today()` gives the computer's local date, and `clock.now()` the current time in UTC. Tests replace both to fix the date.
- **Seeding:** in `sample-data.md`.

## Frontend design

| Need | Library |
|---|---|
| Components, forms, dialogs, date pickers, messages | Mantine (`core`, `hooks`, `form`, `dates`, `notifications`, `modals`) |
| Icons | Tabler Icons |
| Routing | React Router |
| Server data and caching | TanStack Query |
| Tables | TanStack Table, with the server doing the sorting and paging |
| Charts | Recharts |
| Drag and drop | dnd-kit (`core`, `sortable` and `utilities`) |
| Dates | Day.js |
| Fonts, bundled for offline use | Fontsource: Instrument Sans, Instrument Serif, JetBrains Mono |
| Unit tests | Vitest, Testing Library, user-event, MSW, jsdom; coverage with `@vitest/coverage-v8` |
| Linting and formatting | ESLint (`typescript-eslint`, `eslint-plugin-react-hooks`, `eslint-plugin-jsx-a11y-x`), Prettier, at the root |
| Running both servers | `concurrently` and `wait-on`, at the root |

- **Where state lives:** data from the server is kept by TanStack Query. A table's state lives in the address: `?q=&sort=&order=&page=&size=&status=`. There's no other global store.
- **Keeping views up to date:** each change refreshes the queries it affects. For example, moving a deal refreshes the deals list, the deal, its timelines, the pipeline and the dashboard. `api/keys.ts` holds every feature's query keys and which keys each change refreshes.
- **Dates:** date-only strings are read as local dates, through `parseDate` in `lib/format.ts`. `new Date('2026-12-11')` would read as UTC midnight and show the day before in the Americas. The dashboard sends its own `today`, and the frontend uses it.
- **The board:** in `pipeline.md`.
- **Mantine and the brand, and the colors in the two modes:** in `look.md`.
- **Vite:** `optimizeDeps.include` in `vite.config.ts` lists the libraries up front. Without it, Vite re-bundled one in the middle of a session and the page loaded two copies of React.
- **Shared code:**
  - One `DataTable` component gives all three tables their search, sortable headings, paging and row actions.
  - All formatting goes through `lib/format.ts`.
  - The stage list and probabilities, and which color tokens each stage uses, come from `lib/stages.ts`, which mirrors the backend's `stages.py`.
  - The delete messages come from `lib/deleteMessage.ts`.
  - The chart tooltips, on the dashboard and the board, all use `ChartTip`.

## Performance

- The server does the paging, searching, sorting, counting and dashboard arithmetic, using the indexes in the area files' data models.
- The board loads in one request, which returns only what the cards show.
- Cards and column totals are memoized, so a drag redraws only what changed.

## Later

These choices keep the next steps open:
- SQLAlchemy Core with no SQLite-only SQL ("Backend design", above). Moving to Postgres on Supabase then changes the connection settings and adds a migration tool (Alembic).
- Times are stored in UTC.
- Every row has `created_at` and `updated_at`. Recording which user made each change will be a new column.
- The API sits under `/api`. On Render, FastAPI can serve the built frontend from the same address.
