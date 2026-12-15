# Intent: dark mode

## Problem

Accountable only has a light mode, and some people prefer a dark screen.

## Proposed outcome

A dark mode with a toggle on every page, across every section.

- **The toggle** is a labeled "Dark mode" switch at the bottom of the sidebar, below Pipeline. The sidebar is part of the shared layout, so it's on every page, Page not found included.
- **Dark surfaces** follow the brand skill as written: page background `#04232E`, with black `#000000` panels and cards.

## Constraints

- Light mode stays the default, and the app remembers the choice. The choice is saved in the browser, not in the database, so each browser keeps its own.
- Light mode looks exactly as it does today, apart from the toggle. This is checked by eye, by comparing light-mode screenshots from main and from this branch.
- Colors stay in one place, as tokens, with no scattered overrides.
- Text in dark mode meets the same contrast rules as spec.md.
- Charts, dialogs and messages follow the mode too.
- No new dependencies unless the plan makes the case for one.

## Not in this change

- Following the device's own dark mode setting.
- A layout for phones.

## Success criteria

1. npm run check passes.
2. A new end-to-end test proves that the toggle works and is remembered after a reload.
3. Screenshots of the dashboard and the pipeline in both modes are saved in docs/changes/dark-mode/.
