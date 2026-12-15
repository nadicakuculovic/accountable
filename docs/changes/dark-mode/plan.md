# Plan: dark mode

Builds what `intent.md` asks for, as described in `docs/spec.md` (2.1, 2.4, 3.6, 3.7 "Dark mode", 3.8). No new dependencies: Mantine's own color scheme support does the switching and remembering.

## Files that change

**Theme and app entry**

- `frontend/src/theme/tokens.ts` (new): every color token's value, in three groups.
  - **Both modes:** the brand fills (`--sea-green`, `--marigold`, `--coral`, `--cerulean`, `--raspberry`, `--slate`), `--midnight`, `--sea-mist`, `--white`, the wash on the board's column buttons, and the fonts.
  - **Light and dark:**
    - surfaces: `--page`, `--panel`, `--raised`, `--hover`, `--line`, `--grid`, `--edge`, `--shadow`
    - ink: `--ink`, `--ink-soft` (placeholders, axis text, checkbox edges, the switch's off track)
    - focus: `--focus`
    - each color's `-ink` (text shade) and `-tint`
    - the Midnight-or-Sea-Mist fill: `--mark`, `--on-mark`, `--on-mark-strong`, `--mark-icon`
    - charts: `--chart-line`, `--chart-cursor`, `--axis`
  - The light values are today's values, unchanged. The dark values are the ones in spec 3.7.
  - Also the storage key for the saved mode.
- `frontend/src/theme/theme.ts`:
  - `cssVariablesResolver` sets the tokens from `tokens.ts`, plus Mantine's own variables for each mode: body, text, dimmed, placeholder, anchor, error, default, default hover and default border.
  - A `dark` color list built from the dark surfaces.
  - The secondary button and Pagination use tokens in place of hex values.
  - New settings for the "Dark mode" Switch.
  - Component settings wherever Mantine's dark styles need a token set directly, such as inputs, which are black, and dropdowns and messages, which are Midnight.
  - A `variantColorResolver` only if the subtle and light variants miss contrast in dark mode (Phase 3).
- `frontend/src/theme/global.css`:
  - The `:root` block of color values goes, since its values move to `tokens.ts`.
  - The rules use the tokens by their job: `--ink` for text, `--focus` for the ring and `--ink-soft` for the checkbox edge.
- `frontend/src/main.tsx`: `forceColorScheme="light"` is replaced by `defaultColorScheme="light"` and `localStorageColorSchemeManager`, with the key from `tokens.ts`.
- `frontend/index.html`: a short inline script in `<head>` that reads the saved mode and sets `data-mantine-color-scheme` before the app loads.

**Shared components**

- `frontend/src/components/Sidebar.tsx`: the "Dark mode" switch, under the sections.
- `frontend/src/components/layout.css`:
  - The switch sits at the bottom of the sidebar.
  - Section links use `--ink`, hovering uses `--panel`, and the current section uses the `--mark` tokens.
  - Other `--midnight` and `--white` uses move to `--ink` and `--panel`.
- `frontend/src/components/DataTable.css`: `#f5f8f9` becomes `--hover`, and the text uses `--ink`.
- `frontend/src/components/Logo.tsx`: the four hex values become the brand tokens. These have the same value in both modes.
- `frontend/src/components/ChartTip.css`: no change. Tooltips stay Midnight in both modes, and they already use the constant tokens.

**Features**

- `frontend/src/lib/stages.ts`: each stage's and status's `fill`, `shade`, `tint` and `onFill` become `var(--…)` strings in place of hex values.
- `frontend/src/features/dashboard/charts.tsx`: `GRID`, `LINE`, `FILL` and `SLATE` become `var(--grid)`, `var(--chart-line)`, `var(--sea-green)` and `var(--axis)`.
- `frontend/src/features/dashboard/RevenueChart.tsx`: the two `#fff` rings become `var(--panel)`.
- `frontend/src/features/dashboard/DealsWonChart.tsx`: the hover band becomes `var(--chart-cursor)`.
- `frontend/src/features/dashboard/dashboard.css`: the Expected revenue tile uses the `--mark` tokens, and text on panels uses `--ink`. Text on the bright tiles stays `--midnight`.
- `frontend/src/features/pipeline/board.css`:
  - Cards use `--panel`.
  - The dragged card uses `--shadow`.
  - The column button wash uses its token.
  - The column figures use `--ink`.
- `frontend/src/features/pipeline/PipelineStrip.css`, `frontend/src/features/activities/timeline.css` and `frontend/src/features/activities/ActivityIcon.tsx`: any `--midnight` used as text becomes `--ink`.

Each remaining `var(--midnight)` and `var(--white)` gets sorted. If it's text or a surface, it moves to `--ink` or `--panel`. If it's text on a bright fill, it stays.

**Tests**

- `frontend/src/theme/tokens.test.ts` (new): see Proof.
- `frontend/src/theme/theme.test.tsx`: updated for the token-based secondary button, and new cases for Pagination and the Switch.
- `frontend/src/theme/colorSchemeScript.test.ts` (new): runs the inline script from `index.html`.
- `frontend/src/components/Sidebar.test.tsx` (new): the switch.
- `frontend/src/lib/stages.test.ts`: expects token names in place of hex values.
- `frontend/src/test/setup.ts`: clears local storage and the color scheme attribute after each test, so one test's dark mode can't leak into the next.
- `e2e/dark-mode.spec.ts` (new): see Proof.

**Docs**

- `docs/changes/dark-mode/`: `dashboard-light.png`, `dashboard-dark.png`, `pipeline-light.png`, `pipeline-dark.png`.
- `docs/spec.md`: corrected wherever the build had to differ from it. For example, if a dark value changes, its re-measured contrast goes in 3.7.
- `docs/STATUS.md`: dark mode is done.

## Order of work

Each phase ends with `npm run check:quick` passing. The last phase ends with `npm run check`.

**Phase 0: baseline**

1. Run `npm run seed` and `npm run dev`. Then take light-mode screenshots at 1440 px wide of:
   - every section
   - a record page of each kind
   - the Add deal dialog
   - a delete confirmation
   - a timeline menu
   - a message
   - Page not found
2. Keep them outside the repo, for comparing by eye in Phase 4. Take the Phase 4 screenshots on the same day, since the sample data is dated from today.

**Phase 1: tokens, with light mode unchanged**

1. Write `tokens.ts` with the both-modes and light values only, and set them through `cssVariablesResolver`. Remove the `:root` block from `global.css`.
2. Write the first half of `tokens.test.ts`, which pins every light value to today's hex value. Do this before moving any file, so the pin is in place during the move.
3. Move every color value to a token: `stages.ts`, `charts.tsx`, the two chart files, `Logo.tsx`, `board.css`, `DataTable.css` and the button and Pagination settings in `theme.ts`. Then sort each `--midnight` and `--white` use into ink or surface (moves) or on a fill (stays).
4. Update `stages.test.ts` and `theme.test.tsx`.
5. Search the frontend for hex values and `rgb`/`rgba`. Only `tokens.ts` and the Mantine color lists in `theme.ts` may have any.
6. Done when the app looks the same as the baseline, checked by eye, and `forceColorScheme="light"` is still in place, so dark mode can't be reached yet.

**Phase 2: the switch and remembering the choice**

1. Change `main.tsx`: default light, `localStorageColorSchemeManager` with the key from `tokens.ts`, and no `forceColorScheme`.
2. Add the inline script to `index.html`, with the same key.
3. Add the "Dark mode" Switch at the bottom of the sidebar, with its settings in `theme.ts`.
4. Write `Sidebar.test.tsx` and `colorSchemeScript.test.ts`, and change the setup.
5. Write `e2e/dark-mode.spec.ts`. The assertions that check dark colors are added in Phase 3.
6. Done when the switch turns dark mode on and off and the choice survives a reload. The app may still look half done in dark mode at this point.

**Phase 3: dark colors, screen by screen**

1. Add the dark values to `tokens.ts`, plus Mantine's dark variables and its `dark` color list.
2. Write the second half of `tokens.test.ts`: dark values match spec 3.7, every token has both values, and the contrast checks.
3. Go through every screen in dark mode in the real app:
   - the dashboard, including hover on each chart and the strip
   - the three tables: search, sort, paging, an empty search and row hover
   - the three record pages, with the stage control and a timeline with the activity form, menus and follow-ups
   - the pipeline: drag a card, move one with the keyboard, the Late badge
   - every dialog, select dropdown and date picker
   - a delete confirmation and its error
   - messages
   - the server error and the missing record page, and Page not found
4. Fix anything Mantine draws in its own dark colors with a component setting in `theme.ts`. Use a `variantColorResolver` if the subtle ActionIcons, the Loader or the light variants miss contrast.
5. Keep the browser console open throughout, with no errors.
6. Done when every screen matches spec 3.7 "Dark mode", and the e2e test's color checks pass.

**Phase 4: proof and docs**

1. Run `npm run seed`, then take the four screenshots for `docs/changes/dark-mode/` at 1440 px wide.
2. Take light-mode screenshots of the Phase 0 list again, and compare them with the baseline by eye. Only the switch may differ.
3. Correct `docs/spec.md` wherever the build differs from it.
4. Update `docs/STATUS.md`.
5. Run `npm run check` until it passes.

## Risks

- **Light mode drifts during the token move.** This touches every file with a color in it, and light mode is checked by eye.
  - `tokens.test.ts` pins every light value to today's value.
  - Phase 1 ships no dark values, so any visible change at that point is a bug.
  - The existing unit and e2e tests all run in light mode and must pass unchanged.
- **Mantine's dark styles use its own colors in places we don't set.** These include inputs, dropdowns, menus, dialogs, messages, date pickers, the segmented control and hover states. Some use one shade for two jobs: inputs and messages may both read the same `dark` step, but the spec wants inputs black and messages Midnight.
  - Set Mantine's dark variables first, then give each component that's still wrong its own setting in `theme.ts`.
  - The Phase 3 walk-through covers each of them.
- **Variant colors in dark mode.** Mantine works out subtle and light variants from different steps of each color list in dark mode, which affects the Edit and Delete icons, the Loader and Pagination. These can come out too faint. Measure them in Phase 3 and add a `variantColorResolver` only if needed.
- **SVG and `var()`.** Recharts passes `fill` and `stroke` through to SVG attributes, and Chrome resolves `var()` there. Anything that parses a color value, rather than passing it through, would break.
  - jsdom doesn't resolve `var()`, so unit tests check token names, not colors.
  - The e2e test checks the computed color of the chart line in both modes.
- **A flash of light mode, or the saved key drifting.** The inline script and Mantine's manager both need the same storage key.
  - The key lives in one constant.
  - `colorSchemeScript.test.ts` reads `index.html` and fails if the script uses any other key.
  - The e2e test checks the page is dark before the app's code runs.
- **Dark mode leaking between unit tests.** jsdom keeps local storage for the whole file. The setup change clears it after each test.
- **Black panels on the dark page are only 1.3:1 apart.** This is the brand as written. If the screenshots show panels don't separate well enough, that's for the user to decide. Don't change it quietly.

## Proof

**Unit tests (Vitest)**

- `theme/tokens.test.ts`:
  - Every light value equals today's value, from a fixed list of the current hex values.
  - The light and dark groups have the same set of names, so every token has both values.
  - The dark values equal spec 3.7.
  - The both-modes group holds the brand fills, Midnight, Sea Mist and white.
  - Contrast, measured in the test against black, the dark page and Midnight:
    - Ink, `--ink-soft`, each color's dark `-ink` and the dark error color are at least 4.5:1.
    - Each `-ink` on its own dark `-tint` is at least 4.5:1.
    - `--focus` and the chart line are at least 3:1.
- `theme/theme.test.tsx`:
  - The secondary button uses `--panel`, `--ink`, `--hover` and `--edge`.
  - Pagination's current page uses the `--mark` tokens.
  - The Switch has the track and thumb settings from 3.7.
  - Primary and Delete buttons are unchanged.
- `theme/colorSchemeScript.test.ts`: the script from `index.html`, run in jsdom:
  - Nothing saved gives light, and a saved "dark" gives dark.
  - Any other value gives light.
  - If local storage throws, the result is light and the script doesn't throw.
  - The script's key equals the constant in `tokens.ts`.
- `components/Sidebar.test.tsx`:
  - A switch named "Dark mode" is shown and is off at first.
  - Turning it on sets dark mode and saves "dark".
  - Turning it off sets light mode and saves "light".
- `lib/stages.test.ts`: each stage and status maps to its token names, and stage order and probabilities are unchanged.
- Coverage stays at 80% or more.

**End-to-end tests (Playwright)**, `e2e/dark-mode.spec.ts`:

1. **Opens in light mode.** The switch is off, the page is marked light, and the body background is `rgb(240, 244, 245)`.
2. **Turns dark and is remembered:**
   - Turning the switch on marks the page dark.
   - The body is `rgb(4, 35, 46)` and a panel is `rgb(0, 0, 0)`.
   - After a reload, the page is still dark and the switch is still on.
   - The pipeline and Page not found are dark too, with the switch on.
3. **Turns light and is remembered:** turning the switch off and reloading gives light mode.
4. **No flash:** with the dark choice saved and the app's script blocked (`allowedProblems` covers the blocked request), the page is already marked dark.
5. **Charts, dialogs and messages follow the mode.** In dark mode:
   - The revenue line's computed stroke is `rgb(6, 214, 160)`.
   - The Add deal dialog is `rgb(7, 59, 76)`.
   - After saving, the "Deal added" message is `rgb(7, 59, 76)`.

Every other e2e spec runs unchanged in light mode. Each test starts in a fresh browser context with empty storage.

**By hand and by eye**

- The Phase 0 and Phase 4 light screenshots match, apart from the switch.
- Phase 3 covered every screen in dark mode, with no console errors.
- The four screenshots are in `docs/changes/dark-mode/`.

**Success criteria from the intent**

1. `npm run check` passes: Phase 4.
2. A new end-to-end test proves the toggle works and is remembered after a reload: `e2e/dark-mode.spec.ts`, tests 2 and 3.
3. Screenshots of the dashboard and pipeline in both modes: Phase 4.
