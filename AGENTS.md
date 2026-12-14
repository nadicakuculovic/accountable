# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

Read `docs/spec.md` first. It describes the whole product as it stands today.

- `docs/STANDARDS.md`: how code is written in this repo. Follow it in every change
- `docs/TECH_STACK.md`: the stack
- `docs/STATUS.md`: what's done so far

Each change has a folder, `docs/changes/<branch name>/`, with its `intent.md` and `plan.md`. Read only the folder for the current branch (`git branch --show-current`); if there isn't one, the change has no intent or plan. The other folders are records of past changes, so don't read them.

Update `docs/STATUS.md` when you finish a piece of work

## Testing

- `npm test` runs every test: the backend unit tests (pytest), the frontend unit tests (Vitest) and the end-to-end tests (Playwright with Chrome). It runs all three even if one fails, and exits with an error if any test fails.
- Run `npm test` before calling a piece of work finished, and fix failures until it passes. If only md files are changed, do not run tests.
- A test marked `.only` makes the run fail, since it would skip the others.
