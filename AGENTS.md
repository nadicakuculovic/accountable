# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

Read `docs/spec.md` first. It's a short summary of the whole product as it stands today, with an index of the area files in `docs/specs/`, one per area, such as `docs/specs/deals.md`. Then read only the area files the current change touches.

- `docs/STANDARDS.md`: how code is written in this repo. Follow it in every change
- `docs/TECH_STACK.md`: the stack
- `docs/STATUS.md`: what's done so far
- `docs/IMPROVE.md`: follow it at Deploy, after the review fixes and before the merge

Each change has a folder, `docs/changes/<branch name>/`, with its `intent.md` and `plan.md`. Read only the folder for the current branch (`git branch --show-current`); if there isn't one, the change has no intent or plan. The other folders are records of past changes, so don't read them.

Keep the spec files a change affects up to date in the same change: each area file whose area it changes, and `docs/spec.md` when the summary or the index changes, such as for a new area file.

Update `docs/STATUS.md` when you finish a piece of work

## Testing and checks

- `npm test` runs every test: the backend unit tests (pytest), the frontend unit tests (Vitest), the speed tests (pytest, with 5,000 records a table) and the end-to-end tests (Playwright with Chrome). It runs all four even if one fails, and exits with an error if any test fails, if a backend unit test takes more than a second or a frontend one more than five, or if unit test coverage is below 80%.
- `npm run check` runs every check, then `npm test`: Prettier and ESLint for the frontend, ruff format and ruff check for the backend, a complexity limit of 15 per function, tsc and ty for types, and gitleaks for secrets. It runs them all even if one fails, and exits with an error if any fails. `npm run check:quick` is the same without the speed tests and the end-to-end tests, and `npm run format` fixes the formatting.
- Run `npm run format` before you finish a turn that changed code. Otherwise the Stop hook fails on formatting alone, and you spend a turn on it.
- Run `npm run check` before calling a piece of work finished, and fix what it finds until it passes. If only md files are changed, do not run it.
- Fix the code, not the rules: no `eslint-disable`, `noqa` or `type: ignore` comments, no coverage-ignore comments, and no config changes that loosen a check. If a rule doesn't suit the project, ask the user first.
- A test marked `.only` makes the run fail, since it would skip the others.
- Every color is a `var(--…)` token (`frontend/src/theme/tokens.ts`), and jsdom can't resolve CSS variables. In Vitest, check which token an element uses as set on it (`element.style.color` is `'var(--ink)'`), not with `toHaveStyle` or `getComputedStyle`. Check the real colors in Playwright, with `toHaveCSS`.
- `git commit` runs a pre-commit hook (`lefthook.yml`) that formats the staged files, then runs the linters, the type checkers and gitleaks. Don't skip it with `--no-verify`; fix what it finds.
- In Claude Code, `npm run check:quick` runs when you finish a turn, and edits to `.env` are blocked (`.claude/settings.json`). So is any shell command whose text names a `.env` file, even a search or a script that writes text mentioning it to another file. Change such a file with Edit, not a script, and write `[.]env` in a search.

## Styling

- A style on a Mantine part in `frontend/src/theme/theme.ts` or `frontend/src/theme/global.css` reaches every use of that part, in every state, such as disabled or checked. Give a style meant for one use its own variant. After an app-wide one, check the part's other uses and states.

## Running the app

- After stopping a dev server you started in the background, check its port is free (`netstat -ano | findstr :8000`, `:5173` for Vite and `:8080` for `npm start`). On Windows, stopping the task ends only its npm or uv wrapper, and the server keeps running. Stop what's left by its PID, only if you started it, and only then say it's stopped.
