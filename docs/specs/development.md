# Development: commands, checks and tests

Part of the spec. Read `docs/spec.md` first: it has the summary and the index of area files. This file covers the commands, the quality bar, the tests, the hooks, CI and the subagents.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Downloads the libraries if they're missing or out of date, starts the backend and the frontend, creates and seeds the database if it's new, and opens the dashboard in the browser |
| `npm run seed` | Resets the data to the sample data. It works while the app is running; refresh the browser afterwards |
| `npm test` | Runs the backend, frontend and end-to-end tests, all three even if one fails, then shows a table of each one's result. Fails if any test fails or is marked `.only`, or if unit test coverage is below 80% |
| `npm run check` | Runs every check in "Quality", below, then `npm test`, all of them even if one fails. Fails if any of them fails |
| `npm run check:quick` | The same, without the end-to-end tests |
| `npm run format` | Fixes the formatting of the frontend and the backend |

The commands are typed in a terminal in the project folder. Three programs are installed by hand first, once: Node.js 24 or later, uv, and Chrome or Edge (the end-to-end tests need Chrome). There's no separate `npm install` step. The first start needs an internet connection to download the libraries, and later starts work offline. `docs/STATUS.md` lists the programs and says how to run the app.

## Quality

- `npm test` runs:
  - the backend unit tests (pytest)
  - the frontend unit tests (Vitest)
  - the end-to-end tests (Playwright with the installed Chrome)
- It fails if any test fails, or if a test is marked `.only`, which would skip the others.
- The unit tests cover at least 80% of the code. For the backend that counts lines and branches together; for the frontend, lines, statements, functions and branches must each reach 80%. Below that, the run fails.
- `npm run check` also checks the code itself, and fails if any check fails:
  - formatting: Prettier for the frontend, the end-to-end tests and the scripts; ruff format for the backend
  - linting: ESLint with the recommended JavaScript, TypeScript, React Hooks and accessibility rules; ruff check with its default rules
  - complexity: no function above a cyclomatic complexity of 15 (ESLint's `complexity`, ruff's `C901`)
  - types: tsc for the frontend and the end-to-end tests, ty for the backend
  - secrets: gitleaks, over the whole git history and the files git would commit
- No check is switched off in the code: there are no `eslint-disable`, `noqa` or `type: ignore` comments.
- `git commit` runs a pre-commit hook: it formats the staged files, then runs the linters, the type checkers and gitleaks, and stops the commit if any of them fails. It leaves out the tests, so that it stays quick.
- On GitHub, every push to any branch runs gitleaks over the whole git history, then `npm run check:quick`. A leaked secret fails the run before anything else is installed. CI leaves out the end-to-end tests, which run only locally, in `npm run check` and `npm test`.
- In Claude Code, the coding agent, `npm run check:quick` runs when the agent finishes a turn, and what fails is sent back to it to fix, once a turn. The agent can't change `.env`.
- Claude Code has two subagents, in `.claude/agents/`. Both run on Sonnet, and neither changes any code:
  - **reviewer** reviews a branch's changes, or a commit, against `docs/REVIEW.md` and reports its findings under Important, Should fix and Nits. It only reads files and runs commands that read, and a hook holds it to that ("Hooks", below).
  - **ui-check** opens the running app with the Playwright MCP server, takes a screenshot of each page in both modes, checks it against the brand skill and this spec, and reports what's broken or off-brand. Its screenshots go in `.playwright-mcp/`, which git ignores. It doesn't start the app or change the data.
- The tests use their own database, so running them never changes your data.
- An end-to-end test fails if the browser's console shows an error, an API request fails, or the page asks for anything from a host other than 127.0.0.1.
- Passing tests is necessary, but it isn't enough. The app is also used by hand in a real browser, the way a salesperson would, with each screen checked by eye in both modes and no errors in the browser's console.

## Testing design

**Backend: pytest, with FastAPI's TestClient**
- Each test gets a fresh SQLite file, through `ACCOUNTABLE_DB_PATH`, and a fixed clock.
- The tests cover:
  - validation
  - every rule in the area files: stage changes and probability, close date, becoming a customer, furthest stage, card order, the three delete rules, activity links and the follow-up windows
  - search, sort and paging
  - the dashboard's figures, checked against small data sets worked out by hand
  - that the sample data has the counts in `sample-data.md`, every stage, every status, overdue and due-soon follow-ups, and deals won and lost in the last 30 days
  - that data survives reopening the database file, which is what happens on a restart
  - that a reset works while another connection holds the file open
  - the speed targets, using a data set with 5,000 records in each table. The time limits in the test are twice the targets, so a busy machine doesn't fail it.

**Frontend: Vitest, with Testing Library and MSW**
- The unit tests and the end-to-end tests both cover every screen. The unit tests take the most care over the logic most likely to break:
  - the formatters and the stage helpers
  - the API client's handling of errors
  - `DataTable`: the search delay, sorting, paging, the in-between state while a page loads, moving off an empty page, and keeping the state in the address
  - the forms: validation, and choosing a stage setting the probability
  - the delete messages
  - the organization page's lists
  - the timeline and the activity form
  - the board's totals, and its instant update and undo
  - the dashboard's tiles, funnel and follow-ups
  - the "Dark mode" switch, and the inline script that picks the mode before the app loads
  - the color tokens: every token has a light and a dark value, light mode's values are pinned to what they were before dark mode, and the contrast of each dark text color is measured against black, the dark page and Midnight
- Vitest fails the run if a test is marked `.only`.

**End-to-end: Playwright Test with `channel: 'chrome'`**
- The test run starts its own backend on port 8001, with a freshly seeded `e2e/.data/e2e.db`, and its own frontend on port 5174. That frontend uses its own Vite cache, `node_modules/.vite-e2e`, so `npm test` works while `npm run dev` is running.
- The tests run one at a time. Each test creates the records it needs, with names no other test uses, so the tests don't depend on each other. Dashboard tests compare the figures before and after the change they make.
- A test fails if the browser's console shows an error, an API request fails, or the page asks for anything from a host other than 127.0.0.1. A test that causes an error on purpose can allow it.
- The tests cover every section and every action on the screens in the area files, the reset command, and the two error states.
- The board is tested by dragging with `page.mouse`, in small steps, waiting for the move's response, and with the keyboard.
- Refreshing the page is checked after each kind of change.
- Dark mode:
  - A test turns the switch on and checks that the page, a panel and the pipeline are dark, reloads and checks that it's still dark, then turns it off and checks that light mode is remembered after a reload too.
  - With dark mode saved and the app's script blocked, the page is already marked dark.
  - In dark mode, the revenue line, the Add deal dialog and the "Deal added" message have their dark colors.
- Playwright fails the run if a test is marked `.only`.
- Playwright lists the results in the terminal and writes an HTML report to `playwright-report/`, with the trace of each failed test. `npx playwright show-report` opens it.

**Checks: `npm run check`**
- It runs, one after another: Prettier, ESLint, tsc, ruff format, ruff check, ty, gitleaks, then `npm test`. `npm run check:quick` runs the same, with the backend and frontend unit tests in place of `npm test`.
- ESLint runs with `--max-warnings 0`, so a warning fails the check too, and a disable comment that no longer hides anything is an error.
- The coverage settings are in `pyproject.toml` (pytest-cov, with branches) and `frontend/vite.config.ts`. The frontend counts all of `src` except the tests, the test helpers and test fixtures.
- ESLint's `typescript-eslint` needs TypeScript's JavaScript API, which TypeScript 7 doesn't have. npm installs TypeScript 6 at the root for it, as its peer dependency; the frontend's own TypeScript 7 does the type checking. ESLint 10 is used with `eslint-plugin-jsx-a11y-x`, the eslint-community fork of `eslint-plugin-jsx-a11y`, which supports it and has the same rules.
- gitleaks isn't an npm or Python package. `scripts/gitleaks.mjs` downloads the official release for the computer's system into `node_modules/.cache/gitleaks/` the first time, checked against its SHA-256. It scans every commit, then the files on disk except those git ignores, such as `.env`, the database and the installed libraries, which are never committed. Findings are shown with the secret hidden. With `--staged`, it scans only the staged changes, for the pre-commit hook.

**Hooks**
- The pre-commit hook is lefthook's, set in `lefthook.yml`. It formats the staged files with Prettier and ruff format and stages the result. Then it runs, side by side, ESLint and ruff check on the staged files, tsc and ty on the whole project, and gitleaks on the staged changes. A commit takes about 3 to 6 seconds.
- `npm install` installs the hook, through the `prepare` script in `package.json`. lefthook's own install script is turned off in `allowScripts`, so there's one way the hook gets installed.
- While the hook runs, lefthook sets aside the unstaged changes in a file that is only partly staged, and puts them back by line number afterwards. If the formatter changed the number of lines above them, they land in the wrong place. Stage whole files, or run `npm run format` first.
- Claude Code's hooks have their scripts in `.claude/hooks/`. The first two are set in `.claude/settings.json`:
  - `check-on-stop.mjs`, a Stop hook, runs `npm run check:quick` when the agent finishes a turn. If it fails, the hook keeps the agent going and sends it the output of the checks that failed; the full output is in `logs/check-quick.log`. When the agent is already going on because of this hook (`stop_hook_active`), the hook lets it stop without running the checks again, so it blocks once a turn and can't loop.
  - `protect-env.mjs`, a PreToolUse hook, blocks Edit and Write on `.env` and `.env.*`, but not `.env.example`. It also blocks any Bash or PowerShell command that names one of those files, since a command's text can't show reliably whether it writes to the file. So a command that only mentions `.env`, in a commit message, a search or text it writes to another file, is blocked too, and the agent is told to reword it.
- `reviewer-read-only.mjs` is a PreToolUse hook set in the reviewer's own file, `.claude/agents/reviewer.md`, so it applies only to the reviewer. Claude Code can't limit a subagent's Bash to some commands through its tool list.
  - It splits each command at `|`, `&&`, `||`, `;` and `&`, reading quotes and escapes as the shell does, and lets it run only if every part runs a program that reads: `git` with `diff`, `log`, `show`, `status`, `grep`, `blame` and a few others (`branch` only to list), `find` without `-exec` or `-delete`, and `grep`, `cat`, `head`, `tail`, `wc`, `ls`, `pwd`, `cd` and `echo`.
  - Output may go only to `/dev/null`. `$(...)`, backticks, `${...}`, `$'...'` and unquoted braces are blocked, since they could build a word such as `-delete` that isn't in the command's text.
  - A blocked command gets a message listing what the reviewer can run. Hooks in an agent's file run only once the folder is trusted.

**CI: GitHub Actions**
- `.github/workflows/ci.yml` has one job, `check`, on GitHub's Ubuntu runner. It runs on every push to any branch, and not on tags. It uses no secrets, and reads the repo only.
- It checks out the whole history, then downloads gitleaks, the same release as `scripts/gitleaks.mjs`, checked against its SHA-256, and scans every commit. A leaked secret fails the run there, before Node.js or uv is installed.
- Then it installs Node.js 26 and the latest uv, and runs `npm run check:quick`, which installs the libraries itself. That is every check and the unit tests, without the end-to-end tests, so the run needs no browser and starts no servers.
- The actions are pinned to major versions (`@v7`), except `astral-sh/setup-uv`, which has no major version tags and is pinned to a full release.
- The job stops after 30 minutes, in case a check or test hangs.
