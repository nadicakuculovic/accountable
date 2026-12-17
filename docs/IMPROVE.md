# Improve the harness

Run this at Deploy, after the review fixes and before the merge.

1. Look at what went wrong on this change: the review's findings, what the person corrected and what the checks caught. The commits show little of it. Read the change's Claude Code sessions in `~/.claude/projects/` for the person's messages, the Stop hook's feedback and the agent's own errors and fixes. Also read the "where the build differs from the plan" list in `docs/STATUS.md`.
   - Each line of a session file has the `gitBranch` it ran on, so that's how to find the change's sessions. The intent may have started on `main`, before the branch existed. An agent team's teammates are in the session's `subagents/` folder.
   - The files run to several MB, so read them with a short script, not whole: the person's messages, the `stop_hook_summary` entries that have `hookErrors`, and the tool results marked `is_error`. Read the agent's message just before each of the person's, to see what they were answering.
   - Also read the sessions of any change merged since the last round that skipped this step, since their mistakes aren't on the list.
2. Compare what you found with "Seen once" below, and with the earlier changes' sessions for anything that looks new. For a mistake that has happened twice, add the correction to AGENTS.md or docs/REVIEW.md, or suggest a change to docs/STANDARDS.md for the person to make. If a tool can catch it, add it to the checks instead. Then take it off the list. Add each new mistake to the list, with the change it came from.
3. Remove anything out of date, in the harness docs and in the list below.
4. Improve this file, so that the next round makes a better change. Keep this as the last step.

## Seen once

- mvp: deleting the last row on a table's last page left an empty page (review).
- mvp: a list stopped at its limit without saying so (review).
- dark-mode: behavior that came with a library default wasn't in the spec: Mantine's color scheme manager keeps open tabs in step (review).
- dark-mode: the plan was written without checking the code's current values. It put the axis text on a token that would have changed light mode, and listed a token nothing used (build).
- dark-mode: the "before" screenshots were first taken with the change already applied (build).
- dark-mode: a shell command fell back to `python3`, though this repo uses `uv run` (build).
- multi-user: the frontend's catch-all route took only GET but matched every path, so a POST, PATCH or DELETE to an unknown `/api` path got 405 in place of a JSON 404 (review).
- multi-user: the spec relies on sign-ups being off in Supabase's dashboard, and nothing in the code or the deploy checks it (review).
- multi-user: the review asked for a real sign-in against Supabase, which `docs/STATUS.md` already records as done by hand (M2) (review).
- multi-user: a query SQLite allows failed on Postgres (`SELECT DISTINCT` ordered by `lower(industry)`). The tests run only on SQLite, so it was found by hand (build).
- multi-user: the spec made one second per unit test a check, though Design had measured frontend tests at up to 3.8 s. The build couldn't meet it, and the person set five (build).
- multi-user: the search dropdown set its own panel color, so in dark mode it was black where every other menu is Midnight (build, caught by a new end-to-end test).
- multi-user: a file was deleted with `git rm`, which staged the deletion, though the person makes the commits (build).
- multi-user: in the agent team, a teammate left a throwaway probe test in `frontend/src/`, and the lead's Stop hook ran after each teammate's message and failed 13 times on their unfinished work (build).
