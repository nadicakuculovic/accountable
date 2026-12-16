# Dashboard

Part of the spec. Read `docs/spec.md` first: it has the summary and the index of area files. The dashboard is the landing page: how sales are going at a glance, and the follow-ups that need doing. Its look is in `look.md`.

## Rules

**Which date counts**

"Won this month", the monthly charts and "closed in the last 30 days" all use the close date. There's no separate "won on" date. So editing a won deal's close date can move it to another month on the dashboard, and can take it out of the Won column on the board.

## Screen

- **Header:** "Dashboard", today's date and "Add deal".
- **Four figures:**
  - Revenue won this month, with last month's figure beside it.
  - Deals won this month, with last month's figure beside it.
  - Open pipeline: the open deals' total value and how many there are.
  - Expected revenue: the open deals' total value weighted by their probability of close.
- **Monthly charts:** both cover the last 12 months, including this one, which is marked "to date".
  - Line chart: revenue won each month.
  - Bar chart: deals won each month.
- **Funnel:**
  - It covers deals created in the last 12 months: on or after the first day of the month 11 months before this one, the same window as the monthly charts.
  - For each stage from New to Won, it shows the total value of the deals that got at least that far, using each deal's furthest stage. A lost deal counts up to the furthest stage it reached before it was lost.
  - Each stage is labeled with its value, its number of deals and its share of New.
- **Open pipeline by stage:** the value, number of deals and expected revenue of each open stage, shown as one bar split in proportion to each stage's value (`look.md`).
- **Follow-ups:**
  - Two groups, Overdue (oldest first) and Due soon (soonest first).
  - Each follow-up shows its description, its contact or deal (as a link), its date and a "Mark done" checkbox.
  - Every overdue and due-soon follow-up is listed, with no limit.
- **Recent activity:** the 10 latest timeline entries, including stage changes, whose time isn't in the future. Each links to its contact or deal.
- **Hover:** each chart shows the exact figures when you hover over it. Tooltips give months in short, such as "Jul 2026". The pipeline strip's tooltip lists Open deals, Value and Expected revenue.
- **Screen readers:** the two monthly charts also have their figures in a table that only screen readers see.

## API

| Method | Path | Notes |
|---|---|---|
| GET | `/api/dashboard` | Everything on the dashboard, in one response |

`/api/dashboard` returns:
- `today`
- `kpis`: revenue and deals won this month and last month, open value and count, and expected revenue
- `monthly`: 12 entries of `{month, revenue_won, deals_won}`
- `funnel`: 5 entries of `{stage, value, count}`
- `open_by_stage`: 4 entries of `{stage, value, expected_revenue, count}`
- `follow_ups`: `{overdue, due_soon}`
- `recent_activity`

The backend does all of this arithmetic in SQL.
