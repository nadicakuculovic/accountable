# Look: themes, light and dark mode, and visual design

Part of the spec. Read `docs/spec.md` first: it has the summary and the index of area files. This file covers the themes, the two modes, the visual design and how the frontend applies them.

## Themes: Light, Dark and System

- The app has two modes, light and dark. The theme picks one: Light, Dark, or System, which follows the device's own light or dark setting.
- The theme is chosen in the menu under your initials (`users.md`).
- System changes the mode as soon as the device's setting changes, with no reload.
- A browser that hasn't picked a theme opens in Light, whatever the device's setting.
- The change is immediate and covers every section, including the charts, dialogs, menus, messages and the sign-in screen.
- The choice is saved in the browser, not in the database. It's still there after a refresh and after the app restarts. Each browser keeps its own, and it stays with the browser, not the person: it's the same for whoever signs in there, and after signing out.
- A page opened in Dark, or in System on a device set to dark, shows dark from the start, with no flash of light mode. The sign-in screen does too.
- A choice saved with the old "Dark mode" switch, from before the theme moved into the menu, still counts.

## Visual design

These rules come from the brand skill, which takes priority over general design advice.

The colors in this section are light mode's. "Dark mode", at the end of the section, lists what changes in dark mode. Everything it doesn't mention is the same in both modes.

**Type**
- Headings and body use Instrument Sans. Body text is 14 px.
- Instrument Serif is only for accents, such as the dashboard's heading line and empty-state lines.
- JetBrains Mono is for numbers and identifiers: money, percentages and counts in tables, figures and cards. It uses tabular figures, so numbers line up in a column.

**Surfaces**
- The page background is `#F0F4F5`.
- Panels and cards are white and rounded, with no outline.
- Shadows appear only on a card being dragged, on dialogs and on menus.

**Avoid**
- A border on one edge of a panel or card. That rules out a colored stripe down the side of a pipeline card: the stage's color is in the column header, or shows as a dot or a badge.
- A single line across the top of the page.
- Gradient fills. Charts use flat fills.

**Ink**
- Text is Midnight `#073B4C`.
- Secondary text is Slate `#4F6E78`. It has 5.5:1 contrast on white and 4.9:1 on the page background.

**Colors** (contrast was measured for each one):

| Color | Fill | Text on the fill | Shade for small text on light backgrounds |
|---|---|---|---|
| Sea Green | `#06D6A0` | Midnight (6.4:1) | `#057A5C` (5.3:1 on white, 4.8:1 on the page) |
| Marigold | `#FFC145` | Midnight (7.5:1) | `#8A5A00` (5.9:1, 5.4:1) |
| Coral | `#F78C6B` | Midnight (5.1:1) | `#A65A3C` (5.1:1, 4.6:1) |
| Cerulean | `#118AB2` | White, large or bold text only (4.0:1) | `#0B6F90` (5.7:1, 5.1:1) |
| Raspberry | `#EF476F` | White, large or bold text only (3.6:1) | `#BE2A52` (5.8:1, 5.2:1) |
| Slate | `#5A7882` | White (4.7:1) | `#4F6E78` (5.5:1, 4.9:1) |

**Readability of the colors**
- On white, Sea Green, Marigold and Coral are too light for text or thin chart lines (1.6 to 2.4:1). So the bright colors are used as fills with Midnight text, as dots beside a label, and in labeled charts.
- Small text uses the darker shade of each color, from the table above.
- White text on Cerulean or Raspberry is used only when it's large or bold.

**Where each color is used**
- **Buttons:**
  - Primary: Sea Green, with Midnight text.
  - Secondary: white, with Midnight text.
  - Delete: `#BE2A52`, with white text (5.8:1).
- **Links:** Cerulean `#0B6F90`.
- **Focus ring:** Cerulean, on every control, inputs and charts included.
- **Late and Overdue:** Raspberry.
- **Due soon:** Cerulean.
- **Confirmation messages:** Sea Green.

**Stages and statuses**
- **Stages:** New Slate, Qualified Marigold, Proposal Cerulean, Negotiation Coral, Won Sea Green, Lost Raspberry.
  - Slate `#5A7882` is a lighter Midnight, not one of the brand's five colors. The brand's five colors aren't enough for six stages, and the brand's order would make Won raspberry.
  - The dataviz palette check flags these colors: Marigold is light, Slate is grayish, and for people with red-green color blindness Negotiation (Coral) and Won (Sea Green) look close. So color never works alone: every colored part has its name beside it, parts are separated by gaps, the charts have tooltips, and the monthly charts have a table for screen readers.
- **Contact statuses** follow the brand's order for three things side by side: Customer Sea Green, Qualified Marigold, Lead Coral.
- A color always appears with its name.

**Badges** use a light tint of the color as the background, with the color's darker shade as the text. Examples are the stage, the status, Late, Overdue and Due soon.

**Controls**
- Buttons are 38 px high, with 14 px text and 16 px padding each side.
- Checkboxes are 18 px, with a Slate edge.
- **The initials button** is a 38 px circle, the height of a button, filled with Midnight, with the initials in Sea Mist (8.3:1), 14 px semibold.
- **The theme choice** in the menu is three segments, Light, Dark and System, on a track in the page color. The chosen one is a Midnight pill with Sea Mist text, like the current section in the sidebar. The others are in secondary ink, Slate `#4F6E78` (4.9:1 on the track).
- **The search box** is 38 px high and 420 px wide, with a search icon at its start. It's white, like the other inputs. Its dropdown is a menu: white, rounded, with a shadow. The group headings are 12 px semibold, in secondary ink. The match picked with the keyboard or the mouse has the page color behind it, like a hovered row.
- The deal page's stage control fills the current stage with its color. The text is Midnight on Marigold, Coral and Sea Green, and white bold 14 px on Slate, Cerulean (4.0:1) and Raspberry (3.6:1). That meets the "large or bold" rule above, though WCAG AA counts bold text as large only from 18.66 px.

**Who added and changed a record** is in secondary ink, at the caption size, on record pages and timeline entries.

**The sign-in screen**
- One white panel, 400 px wide, with 20 px rounding, in the middle of the page background.
- The logo and the name Accountable at its top, with the line "The team's customers and sales, in one place." in Instrument Serif.
- The fields and a full-width primary "Sign in" button. The "No account?" line is in secondary ink.
- On the local copy, each teammate is a full-width secondary button, with their initials in a small Midnight circle and their name.

**Pipeline cards** have:
- the deal name in semibold Midnight
- the organization in Slate
- the value in JetBrains Mono
- the close date
- a Late badge above the name, if the deal is late
- no stage color: that is in the column header

**Charts**

These follow the dataviz rules, with the brand's colors.

- **Revenue won (line):**
  - The line is 2 px, in the darker Sea Green `#057A5C`, over a flat, light Sea Green fill.
  - Hovering shows a crosshair and a tooltip with the month, the revenue and the number of deals won.
- **Deals won (bars):**
  - Bars are in `#057A5C`, with 4 px rounded tops and 2 px gaps.
  - Hovering over a bar shows a tooltip.
- **Funnel:**
  - Horizontal bars, in each stage's fill color.
  - The labels (stage, value, number of deals, share of New) sit above the bars in Midnight, not inside them.
- **Open pipeline by stage:** the pipeline strip, described under "Design reference" below.
- **Tooltips** use labeled rows, such as Open deals, Value and Expected revenue.
- **On every chart:**
  - One y-axis.
  - Light grid lines.
  - Axis text in Slate.
  - A heading, and a short line saying what the chart counts, such as "Deals won, by close date, last 12 months".

**Design reference: Signal (mockup 3)**

The look is mockup 3, Signal, chosen from three mockups in `docs/mockups/`: 1 Ledger, 2 Desk and 3 Signal. The build looks like `docs/mockups/3-signal.html` and its two screenshots, `3-signal-dashboard.png` and `3-signal-pipeline.png`. The mockup's records are made up. Where the mockup and this spec disagree, this spec wins.

- **Navigation:**
  - It sits straight on the page background, with no panel.
  - The current section is a Midnight pill, with Sea Mist text and a Sea Green icon.
  - The logo mark sits beside the name Accountable. It is a Midnight rounded square with three rising bars in Sea Green, Marigold and Coral.
- **The four figures are colored tiles:**
  - Revenue won this month on Sea Green.
  - Deals won this month on Marigold.
  - Open pipeline on Coral.
  - Expected revenue on Midnight, with a Sea Mist label and a white figure.

  The first three have Midnight text.
- **The pipeline strip:**
  - One bar, split in proportion to the value in each open stage. Each part is in its stage's color, with a 3 px gap between parts.
  - Under each part are the stage, its value, its number of deals and its expected revenue. Hovering over a part shows the same figures.
  - The dashboard shows the strip full size, under the tiles.
  - The board shows a slim version under its header, with only the stage names and values.
- **Dashboard order:**
  1. The header: "Dashboard", today's date and "Add deal".
  2. The four tiles.
  3. The pipeline strip.
  4. Revenue won by month, across the full width.
  5. The funnel, with deals won by month under it, beside the follow-ups.
  6. Recent activity, across the full width, in two columns.
- **Board columns:**
  - Each column's header is filled with its stage color. It shows the stage name in 19 px bold and the "Add deal" button.
  - 19 px bold counts as large text, so white on Cerulean (4.0:1) and on Raspberry (3.6:1) is readable enough. The other headers use Midnight text, except New (Slate), which uses white.
  - The column's figures sit under the header, on the page background.
  - Column scrollbars are hidden, but the columns still scroll.
- **Rounding:**

  | Element | Rounding |
  |---|---|
  | Tiles | 22 px |
  | Panels | 20 px |
  | Column headers | 14 px |
  | Cards | 12 px |
  | Buttons | 10 px |

**Dark mode**

The brand gives dark mode a `#04232E` page, black panels and cards, and Sea Mist ink. There's no mockup for it. The screenshots of the dashboard and the pipeline in both modes are in `docs/changes/dark-mode/`. Contrast was measured for each color below, on the three surfaces text sits on in dark mode: black panels, the dark page and Midnight.

- **Surfaces:**

  | What | Dark mode |
  |---|---|
  | Page background | `#04232E` |
  | Panels and cards | Black `#000000`, rounded, with no outline |
  | Dialogs, menus, dropdowns, date pickers and messages | Midnight `#073B4C`, which stands out from black panels (1.7:1) |
  | Inputs | Black, with a `#2C4A55` edge |
  | Hovered rows and secondary buttons | `#04232E` |
  | Grid lines and dividers | `#1F3C47` |
  | Shadows | Black at 60% |

- **Ink:**
  - Text is Sea Mist `#CDD8DB`: 14.4:1 on black, 11.2:1 on the dark page and 8.3:1 on Midnight.
  - Secondary text, placeholders, axis text and checkbox edges are `#9AAEB4`, a light Slate: 9.1:1, 7.1:1 and 5.2:1.
- **Colors:**
  - The fills are the same as in light mode, and so is the text on them. That covers the four tiles, the board's column headers, the deal page's stage control, the primary and Delete buttons, checked checkboxes, the funnel's bars and the pipeline strip.
  - Small colored text uses a lighter shade of each color, in place of the darker one.
  - Badges, and anything else light mode draws as a tint with the color's shade as text, use a dark tint with the lighter shade. Each tint is the color's fill at 20% over black.

  | Color | Shade for small text on dark backgrounds (on black, the dark page, Midnight) | Tint | Shade on its tint |
  |---|---|---|---|
  | Sea Green | `#6BE7C8` (13.9:1, 10.8:1, 8.0:1) | `#012B20` | 10.2:1 |
  | Marigold | `#FFD679` (15.2:1, 11.8:1, 8.7:1) | `#33270E` | 10.5:1 |
  | Coral | `#FAB199` (11.8:1, 9.2:1, 6.8:1) | `#311C15` | 9.0:1 |
  | Cerulean | `#64B6D1` (9.2:1, 7.1:1, 5.3:1) | `#031C24` | 7.7:1 |
  | Raspberry | `#F5809C` (8.5:1, 6.6:1, 4.9:1) | `#300E16` | 7.0:1 |
  | Slate | `#9AAEB4` (9.1:1, 7.1:1, 5.2:1) | `#12181A` | 7.8:1 |

- **Where the shades are used:**
  - Links, Due soon and the focus ring: Cerulean `#64B6D1`. The ring is on every control, as in light mode.
  - Late, Overdue, the errors under fields, the Delete icons in tables, the Delete item in the timeline menu and the weekend days in date pickers: Raspberry `#F5809C`. In light mode the menu item and the weekend days keep Mantine's own reds.
- **Midnight fills become Sea Mist.** Where light mode fills something with Midnight to mark it out, dark mode fills it with Sea Mist, with Midnight text (8.3:1):
  - the current section in the sidebar, whose icon is the darker Sea Green `#057A5C` (3.7:1)
  - the current page in a table's paging
  - the Expected revenue tile, whose label and figure are both Midnight
  - the initials button, and the teammates' initials on the local copy's sign-in screen
  - the chosen theme in the menu. Its track is the dark page color, and the other two are in `#9AAEB4` (7.1:1 on the track)

  Chart tooltips are the exception. They stay Midnight, as in light mode, since they sit on black panels.
- **Buttons:** primary and Delete are the same as in light mode. Secondary is black, with Sea Mist text and a `#2C4A55` edge.
- **The logo** is the same in both modes. Its Midnight square is only 1.4:1 against the dark page, so the three bars carry it.
- **Pipeline cards** are black, with the deal name in semibold Sea Mist and the organization in `#9AAEB4`. The column figures under each header sit on the dark page, in Sea Mist and `#9AAEB4`. A dragged card's shadow is black.
- **Charts:**
  - The revenue line and the deal bars are Sea Green `#06D6A0` (11.1:1 on black), in place of `#057A5C`.
  - The fill under the line is the same flat Sea Green at 16%, which comes out dark on black. The line has 8.9:1 against it.
  - The hovered point's ring is black, the panel color, as it's white in light mode.
  - The bar chart's hover band is a faint Sea Mist with a `#1F3C47` edge, in place of a faint Midnight with a light gray edge.
  - Grid lines are `#1F3C47`, axis text is `#9AAEB4`, and the funnel's labels are Sea Mist.
  - Every stage fill reaches 3:1 on black, with Slate the lowest at 4.4:1. The dataviz check flags the same things as in light mode, and also that Sea Green and Coral are brighter than its dark-mode band. The answer is the same: every colored part has its name beside it, parts are separated by gaps, the charts have tooltips, and the monthly charts have a table for screen readers.

## In the frontend

- **Mantine and the brand:**
  - Mantine's automatic text contrast is off, and the buttons, badges and tooltips have their own styles, so Mantine's defaults don't drift from the brand.
  - The brand colors are set with `cssVariablesResolver` in `theme/theme.ts`. Plain `:root` rules lose to Mantine's own. Mantine's `gray-7`, which it uses for secondary text, is Slate ink. In dark mode its secondary text is the dark mode's secondary ink ("Visual design", above).
  - The 14 px text size is set on `body`, not `html`. Mantine sizes its parts in rem and expects a 16 px root.
- **Colors and the two modes:**
  - Every color is a token: a CSS variable with a light value and a dark value. The values are defined once, in `theme/tokens.ts`, and set through `cssVariablesResolver` in `theme/theme.ts`. Mantine marks the mode on the page's root element (`data-mantine-color-scheme`), and the variables follow it.
  - No other file has a color value, apart from Mantine's color lists in `theme/theme.ts`. The CSS, the components, the logo, the charts and `lib/stages.ts` all use the variables. Recharts takes `var(--…)` for its fills and strokes.
  - Tokens are named by their job, such as the page, a panel, ink, secondary ink, grid lines, and each color's text shade and tint, so their values can differ between the modes. The brand's fill colors, Midnight and Sea Mist have one value in both modes.
  - The themes use Mantine's own color scheme support, with no new library. Its three schemes are `light`, `dark` and `auto`, which is System. `defaultColorScheme` is light, and `localStorageColorSchemeManager` saves the choice in the browser's local storage, under the same key as before, so a choice saved with the old switch still counts. With `auto`, Mantine follows the device's `prefers-color-scheme` and changes with it. Mantine's `dark` color list is replaced with the brand's dark surfaces, so its inputs, menus and dialogs match.
  - Mantine uses some steps of that list for more than one job: inputs and messages would get the same color. So inputs, unchecked checkboxes and the paging buttons get the panel color from a setting in `theme/theme.ts` or a rule in `theme/global.css`, and dialogs, menus and messages keep Midnight.
  - A few lines of inline script in `frontend/index.html` read the saved choice and set the mode on the root element before the app loads, so a page opened in dark mode doesn't show light first. For `auto` the script asks the device, with `matchMedia('(prefers-color-scheme: dark)')`. Anything else, or nothing saved, is light. A style beside the script gives a page marked dark `color-scheme: dark`, so until the app's colors arrive the browser draws a dark page, not a white one.
