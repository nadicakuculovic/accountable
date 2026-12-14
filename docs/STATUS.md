The MVP in `docs/plan.md` is built: all nine phases (0 to 8), with every test in its Proof section, and the hands-on check in a real browser (criterion 8) is done.

## Install

1. Node.js 24 or later (26 LTS is what the stack names).
2. uv. It installs Python 3.12 itself.
3. Google Chrome, for the end-to-end tests.

## Run

From the repo root:

- `npm run dev` installs the libraries the first time (a few minutes), then starts the API on 127.0.0.1:8000 and the app at http://127.0.0.1:5173. The first start creates `data/accountable.db` with the sample data.
- `npm run seed` resets the database to the sample data. It works while the app runs; refresh the browser afterwards.
- `npm test` runs the backend tests (pytest), the frontend tests (Vitest), then the end-to-end tests (Playwright with Chrome). It runs all three even if one fails, ends with a table of each one's exit code, and exits with an error if any test failed. The end-to-end tests start their own servers on ports 8001 and 5174 with their own database in `e2e/.data/`, so `npm run dev` can stay running.

If port 8000 is taken, the API can't start and `npm run dev` stops both servers. Find the other program and stop it: on Windows `netstat -ano | findstr :8000`, then `taskkill /PID <pid>`; on macOS or Linux `lsof -i :8000`. If 5173 is taken, Vite uses the next free port and prints it.

## Tests

`npm test` passes: 150 backend tests (B1 to B12), 81 frontend tests in 17 files (F1 to F11, plus `OrganizationPage.test.tsx`), and 33 end-to-end tests (E1 to E9). It also passed from a clean copy of the repo (no `node_modules`, `.venv` or database).

## Where the code differs from the plan

- **Files the plan doesn't list:** `backend/accountable/fields.py` (shared field types and checks); in `frontend/src`, `api/queryClient.ts`, `components/ChartTip.tsx` (the figures tooltip, shared by the dashboard and the board), `components/FormDialog.tsx`, `components/RecordLayout.tsx`, `lib/forms.ts`, `lib/notify.ts`, `features/deals/DealList.tsx`, `features/deals/StageControl.tsx`, `features/activities/ActivityIcon.tsx` and `features/dashboard/charts.tsx`; and for the tests, `test/server.ts` (msw), `test/render.tsx` and `features/dashboard/fixtures.ts`.
- **`npm test` uses `concurrently`** (`--max-processes 1 --success all`) in place of the plan's `test:api && test:web && test:e2e`. With `&&`, a backend failure stopped the frontend and end-to-end tests from running at all. Vitest (`allowOnly: false`) and Playwright (`forbidOnly: true`) also fail the run if a test is marked `.only`, which would otherwise skip every other test and still pass.
- **`httpx2` instead of `httpx`** in the dev group: Starlette's TestClient warns that `httpx` is deprecated in favor of it.
- **Emails ending in `.test` are accepted.** The sample data uses them, and `email-validator` rejects special-use domains unless told not to.
- **`VITE_CACHE_DIR`:** Vite 8 locks its cache folder while a dev server runs, so the end-to-end server uses its own cache (`node_modules/.vite-e2e`) and `npm test` works alongside `npm run dev`.
- **`optimizeDeps.include` in `vite.config.ts`** lists the libraries up front. Without it, Vite re-bundled one in the middle of a session and the page loaded two copies of React ("Invalid hook call").
- **Mantine's colors are set with `cssVariablesResolver`** in `theme/theme.ts`. Plain `:root` rules lose to Mantine's own, which left error text, placeholders and secondary text below the contrast in 3.7 of the spec. Mantine's `gray-7`, which it uses for secondary text, is Slate ink. The focus ring is Cerulean on every control, inputs and charts included.
- **The 14px text size is set on `body`, not `html`.** Mantine sizes its parts in rem and expects a 16px root; with 14px on `html` every Mantine size came out at 87.5% (a 32px button, 8.75px rounding). Buttons are 38px high with 14px text and 16px padding, and checkboxes 18px with a Slate edge, as in the mockup.
- **Stage colors and the dataviz palette check:** the stage colors from the spec fail an automated palette check (Marigold too light, Slate too gray, Won and Coral close for color-blind readers). They're kept because the spec sets them. Every colored part also has a text label, parts are separated by gaps, the charts have tooltips, and the revenue chart has a table for screen readers.
- **The current stage on a deal's page** is white bold 14px text on Cerulean (4.0:1) for Proposal and on Raspberry (3.6:1) for Lost. That meets 3.7 of the spec ("large or bold text"), but WCAG AA counts bold text as large only from 18.66px.

## History

- 2026-12-11: `docs/intent.md` clarified after an interview (delete rules, required fields, stage probabilities, timelines, Won/Lost handling, follow-up window, scale, browsers, date format, test coverage).
- 2026-12-11: `docs/spec.md` written: requirements and design for the MVP. All eleven concerns are decided and recorded under Decisions. The coverage target was dropped for now: `docs/intent.md` lost success criterion 8 (so the old 9 is now 8) and lists coverage under its open questions.
- 2026-12-11: Three mockups of the dashboard and pipeline in `docs/mockups/` (1 Ledger, 2 Desk, 3 Signal), each with a screenshot of both screens. Mockup 3, Signal, was chosen and is recorded in `docs/spec.md` (3.7, "The chosen look").
- 2026-12-11: `docs/plan.md` written: files that change, the order of work in nine phases (0 to 8), risks, and proof (12 backend, 11 frontend and 9 end-to-end test groups). No code yet.
- 2026-12-11: Plan revised: the code is grouped by feature on both sides (backend package `accountable`, frontend `src/features/`), with rules for how the folders use each other. Two one-function modules were dropped, and a risk (R13) was added about keeping the SQL portable to Postgres. `docs/spec.md` 3.2 and 3.5 updated to match.
- 2026-12-11: Phases 0 to 8 built: the one-command start, the backend (records, rules, board, dashboard, sample data, reset), the five screens, timelines, the drag-and-drop board and the dashboard. Accessibility pass and comparison with the Signal mockups done. The first run from a clean copy found a race: FastAPI commits a `yield` dependency only after the response is sent, so a request made straight after a save could miss it (80 of 300 tries in a check against the real server). The connection dependency now commits before responding (`TRANSACTION` in `db.py`, with a test in `test_db.py`), and the same check finds no misses. All tests pass from a clean copy.
- 2026-12-11: The four small gaps the plan filled (R12) are now in `docs/spec.md`: a close date set in the same edit as Won or Lost is kept (2.3), the funnel's 12-month window (decision 5), "Show more" on long timelines and no limit on the dashboard's follow-ups (2.4).
- 2026-12-11: Fixed a flaky end-to-end test ("sort by name both ways and page forward"). While the next page loaded, the tables kept the last page's rows but already showed the next page's range ("26–34 of 34"), and the test read the rows in that moment (seen in its trace). The range now follows the rows on screen, the table is marked `aria-busy` while loading, and the e2e `column()` helper waits for that. A Vitest test holds a page's response to check the in-between state. The deals sorting test now searches by its own organization, so leftover data from earlier runs can't push its deals to page 2. Both tests passed 20 runs each in a row.
- 2026-12-11: `npm test` now runs all three test suites even when one fails, and fails if any test fails or is marked `.only`. Checked with three throwaway tests (a failing pytest, a Vitest `it.only` and a failing Playwright test): all three suites ran, each was reported, and `npm test` exited with 1. Playwright also rejected a `test.only`. With them removed, `npm test` passes: 150, 78 and 32 tests. `AGENTS.md` now says to run `npm test` before calling work finished.
- 2026-12-11: Compared the running app with the Signal mockup (`docs/mockups/3-signal.html`) using Playwright: matching elements on the dashboard and the board were measured in both (size, spacing, fonts, colors, rounding), and the charts and tooltips checked by position. Fixed what differed: the root font size, which shrank every Mantine part (the "Add deal" button was 32px with 13px text against the mockup's 38px and 14px); checkbox edges (Mantine's light gray, 1.5:1 on white, against the mockup's Slate); follow-up count badges, panel heading spacing, activity icon size and line height, the Late badge on cards and the column add icon; chart axis margins (the plot area and labels now sit exactly where the mockup's do); the y-axis letter spacing; short month names in chart tooltips ("Jul 2026"); and the pipeline strip's tooltip, which now uses the same labeled rows as the chart tooltips (Open deals, Value, Expected revenue). A new end-to-end test hovers the strip and the funnel. The remaining differences are the sample data. `npm test` passes.
- 2026-12-14: Criterion 8, the hands-on check in a real browser, done by the user.
- 2026-12-14: Two fixes from a review of the branch against `docs/REVIEW.md`. Deleting the last row on a table's last page left that page empty, with a line such as "76–75 of 75": the address kept the old page number. A table whose page comes back with no rows now moves to the last page that has rows, replacing the address so Back doesn't lead to the empty page (a new test in `DataTable.test.tsx`). The organization page's contacts list stopped at 100 without saying so; it now says "Showing 100 of 140", as its deals list does (`OrganizationPage.test.tsx`).
