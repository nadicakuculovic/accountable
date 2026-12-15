# Improve the harness

Run this at Deploy, after the review fixes and before the merge.

1. Look at what went wrong on this change: the review's findings, what the person corrected and what the checks caught. The commits show little of it. Read the change's Claude Code sessions in `~/.claude/projects/` for the person's messages, the Stop hook's feedback and the agent's own errors and fixes. Also read the "where the build differs from the plan" list in `docs/STATUS.md`.
2. Compare what you found with "Seen once" below. For a mistake that has happened twice, add the correction to AGENTS.md or docs/REVIEW.md, or suggest a change to docs/STANDARDS.md for the person to make. If a tool can catch it, add it to the checks instead. Then take it off the list. Add each new mistake to the list, with the change it came from.
3. Remove anything out of date, in the harness docs and in the list below.
4. Improve this file, so that the next round makes a better change. Keep this as the last step.

## Seen once

- mvp: deleting the last row on a table's last page left an empty page (review).
- mvp: a list stopped at its limit without saying so (review).
- dark-mode: a rule in `global.css` on a Mantine part was as specific as Mantine's own state rules, and loaded after them. It overrode one: an unticked checkbox lost its disabled look (review).
- dark-mode: behavior that came with a library default wasn't in the spec: Mantine's color scheme manager keeps open tabs in step (review).
- dark-mode: the plan was written without checking the code's current values. It put the axis text on a token that would have changed light mode, and listed a token nothing used (build).
- dark-mode: the "before" screenshots were first taken with the change already applied (build).
- dark-mode: a shell command fell back to `python3`, though this repo uses `uv run` (build).
