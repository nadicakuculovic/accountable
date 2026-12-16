# Spec: Accountable

This file describes Accountable as it is today: the problem it solves, what it does (section 2) and how it's built (section 3). A change edits this file on its branch, so that once the change is merged, this file describes the product with that change in it. Each change's own intent and plan are in `docs/changes/<branch name>/`. The first change, the MVP, is in `docs/changes/mvp/`.

The stack is in `docs/TECH_STACK.md`. The look follows the brand skill (`.claude/skills/brand/`) and the design reference in 3.7.

## Problem

A small business keeps track of its customers and sales in spreadsheets, inboxes and people's heads. Nobody can see at a glance which companies we deal with, who our contacts are, what's in the sales pipeline, what happened last with a customer or what needs doing next.

## 1. What Accountable is

Accountable is a business management system: a sales CRM that will grow into a full Business OS, including ERP. Today it's a complete sales CRM for one person, running on their own computer: a private Salesforce that does the everyday CRM essentials really well. It should feel sharp, modern and professional, and be a pleasure to use.

**Who uses it:** one salesperson, on their own computer, every day. The rest of the sales team joins later. No other systems are involved yet.

**Five sections:**

| Section | What it's for |
|---|---|
| Dashboard | The landing page: how sales are going at a glance, and the follow-ups that need doing |
| Organizations | The companies we do business with, each with its contacts and deals |
| Contacts | The people we deal with, including leads and customers, each with a timeline |
| Deals | The potential sales, each with its stage, value, close date and timeline |
| Pipeline | The deals as cards on a board, one column per stage, moved by dragging |

**Four kinds of record:**

- **Organization:** a company we do business with. It has many contacts and many deals.
- **Contact:** a person we deal with, usually at an organization, with a status of lead, qualified or customer. A lead is a contact with the lead status, so there's no separate list of leads.
- **Deal:** a potential sale, with an organization and a main contact, moving through six stages.
- **Activity:** a note, call or email that happened, or needs to happen, with a contact or a deal, with an optional follow-up date.

It's for a laptop or desktop screen, has a light mode and a dark mode, and comes with realistic sample data (2.5).

**Not in Accountable yet:**

- Sign-in, user accounts, several people sharing the same data, or a record of who did what
- Reaching Accountable from anywhere but the computer it runs on
- A layout for phones
- Following the device's own light or dark setting
- AI features
- Email, calendar or phone integrations
- Currencies other than US dollars
- Reports beyond the dashboard
- Tags or custom fields
- Changing the pipeline stages
- Importing or exporting data

## 2. Requirements

### 2.1 General

- **Running:** one command starts Accountable on Mac, Linux or Windows (2.6).
- **Saving:** every change is saved as soon as it's made. Changes are still there after a browser refresh and after the app restarts.
- **Offline:** after the first start, the app works without an internet connection. No fonts, scripts or images are loaded from the internet.
- **Browsers:** the app works in current Chrome and Edge. Layouts are designed for 1280 px wide and up, and stay usable down to 1024 px.
- **Speed:** these targets are for a typical laptop with up to 5,000 records in each table. Searching, sorting and paging a table responds within half a second. The dashboard loads within a second. Dragging a card on the board feels instant.
- **Look:** every screen is sharp, modern and professional, and follows the brand, in both modes. The dashboard is visually stunning, with a line chart, a bar chart and a visual of the pipeline (3.7).
- **Light and dark mode:**
  - The app opens in light mode. The "Dark mode" switch at the bottom of the sidebar turns dark mode on and off.
  - The change is immediate and covers every section, including the charts, dialogs, menus and messages.
  - The choice is saved in the browser, not in the database. It's still there after a refresh and after the app restarts, and each browser keeps its own.
  - A page opened in dark mode shows dark from the start, with no flash of light mode.
  - The app doesn't follow the device's own light or dark setting.
- **Formats:**

  | What | Format |
  |---|---|
  | Date | Dec 11, 2026 |
  | Date and time | Dec 11, 2026, 2:30 PM |
  | Money | $12,500: whole dollars, always with the $ |
  | Money on chart axes | May be shortened, such as $120K or $1.2M |
  | Probability | 40% |

- **"Today"** is the computer's local date. Late, overdue, due soon, this month and the last 30 days all count from it.
- **Wording:** plain business English, with short labels and no exclamation marks. Examples: "Add deal", "Log activity", "Mark done".

### 2.2 Records

Every record also has a created time and an updated time. These aren't shown, but some features use them.

**Organization**

| Field | Required | Rules |
|---|---|---|
| Name | Yes | 1 to 200 characters, trimmed |
| Website | No | Stored as typed. Shown as a link, with `https://` added if there's no scheme |
| Industry | No | Free text up to 100 characters. The form suggests industries already in use |
| Notes | No | Up to 5,000 characters, several lines |

**Contact**

| Field | Required | Rules |
|---|---|---|
| Name | Yes | 1 to 200 characters, trimmed |
| Email | No | Must look like an email address, up to 320 characters. Addresses at special-use domains such as `.test` are accepted; the sample data uses them |
| Phone | No | Free text up to 50 characters |
| Job title | No | Up to 200 characters |
| Organization | No | One organization |
| Status | Yes | Lead, Qualified or Customer. A new contact starts as Lead |

**Deal**

| Field | Required | Rules |
|---|---|---|
| Name | Yes | 1 to 200 characters, trimmed |
| Organization | Yes, when created | Can be changed but not cleared by hand. It's empty only if its organization was deleted, and the deal can then be saved without one |
| Main contact | No | Any contact. Picking a contact who has an organization fills in the deal's organization if it's empty |
| Stage | Yes | New, Qualified, Proposal, Negotiation, Won or Lost |
| Value | Yes | Whole US dollars, from 0 to 1,000,000,000 |
| Probability of close | Yes | Whole percent, 0 to 100. Starts at the stage's usual probability |
| Close date | No | The expected close date while the deal is open, and the actual one once it's won or lost |

**Activity**

| Field | Required | Rules |
|---|---|---|
| Type | Yes | Note, Call or Email. Stage-change entries are a fourth type that only the app creates |
| Description | Yes | 1 to 5,000 characters |
| When it happened | Yes | Date and time. Defaults to now |
| Contact, deal | At least one | See "Activities and timelines" in 2.3 |
| Follow-up date | No | A date |
| Done | No | Applies only to activities with a follow-up date. Starts as not done |

### 2.3 Rules

**Stages and probability**

- The stages, in order, are New, Qualified, Proposal, Negotiation, Won and Lost. The first four are open and the last two are closed.
- The usual probability of close for each stage is: New 5%, Qualified 20%, Proposal 40%, Negotiation 70%, Won 100%, Lost 0%.
- In the deal form, choosing a stage sets the probability field to that stage's usual probability. Choosing Won or Lost also sets the close date field to today. You can change either before saving.
- When a deal's stage changes, its probability becomes the new stage's usual probability. The exception is an edit that sets the probability as well, which keeps the probability that was set. This applies however the stage changes: by drag, in the form or on the deal's page.
- A probability set by hand stays until the stage changes.
- A deal's expected revenue is its value times its probability, shown rounded to the nearest dollar.

**What happens when a deal changes stage**

1. An entry such as "Moved from Proposal to Negotiation" is added to the deal's timeline. It is dated now and linked to the deal's main contact.
2. If the new stage is Won or Lost, the close date becomes today. As with probability, an edit that sets the close date as well keeps the date that was set. The close date can be edited afterwards.
3. If the new stage is Won and the main contact isn't already a customer, the main contact becomes a customer, and a message says so: "Maya Chen is now a customer." The status can be changed back by hand.
4. The deal's furthest stage reached is updated. Lost never counts as further. The funnel uses it (2.4).

Moving a card within its own column doesn't change its stage, so none of this happens.

Creating a deal isn't a stage change, so no timeline entry is added. A deal created at Won or Lost does follow rules 2 and 3: an empty close date is set to today, and a deal created at Won makes its main contact a customer.

**Moving a deal back out of Won or Lost**

- The deal takes its new stage's usual probability, as with any stage change.
- It keeps its close date. If that date is before today, the deal shows as late until the date is changed.
- The main contact stays a customer.

**Which date counts**

"Won this month", the monthly charts and "closed in the last 30 days" all use the close date. There's no separate "won on" date. So editing a won deal's close date can move it to another month on the dashboard, and can take it out of the Won column on the board.

**Late deals**

A deal is late when it's open and its close date is before today. A late deal has a "Late" badge in the Deals table, on its pipeline card and on its own page.

**Order on the board**

- Each deal has a place in its stage's column. A dropped card stays where it was dropped, including after a refresh.
- A new deal goes to the top of its column. A deal whose stage changes through the form or its page also goes to the top of its new column.
- The Won and Lost columns show only deals whose close date is no more than 30 days before today.

**Deleting**

- Every delete asks first. The message says what will happen to the linked records. Counts of zero are left out.

  | Deleting | Message |
  |---|---|
  | Organization | "Delete Northwind Logistics? Its 4 contacts and 3 deals will stay, without an organization." |
  | Contact | "Delete Maya Chen? This contact's 2 deals will stay, without a main contact. The 9 activities logged on this contact will be deleted." |
  | Deal | "Delete Website redesign? The 6 activities logged on this deal will be deleted." |
  | Activity | "Delete this call?" |

- **Deleting an organization:** its contacts and deals stay, without an organization.
- **Deleting a contact:**
  - Their deals stay, without a main contact.
  - Activities logged on the contact are deleted.
  - Activities logged on a deal and linked to the contact stay on the deal, and are no longer linked to the contact.
- **Deleting a deal:**
  - Activities logged on the deal are deleted, including its stage-change entries.
  - Activities logged on a contact and tied to the deal stay on the contact, and are no longer tied to the deal.

**Activities and timelines**

- **An activity logged on a contact** is linked to that contact. It can also be tied to one of their deals, and then it shows on both timelines. "Their deals" means the deals where they are the main contact, and no other deal can be chosen.
- **An activity logged on a deal** is linked to the deal and, automatically, to the deal's main contact at that moment. It shows on both timelines. If the main contact changes later, the activity stays linked to the earlier contact.
- Each activity remembers which record it was logged on. That decides what happens to it when something is deleted (above).
- **Editing an activity:** you can change its type, description, when it happened, follow-up date and done. If it was logged on a contact, you can also change which deal it's tied to. The record it was logged on can't be changed.
- **Stage-change entries** are written by the app and can't be edited or deleted. They show on the deal's timeline, on its main contact's timeline and in the dashboard's recent activity, and they're deleted with the deal.
- **A deal's timeline** shows every activity linked to the deal.
- **A contact's timeline** shows every activity linked to the contact, including the stage changes of deals they were the main contact for.
- **Timeline order:** newest first, by when the activity happened. Activities that happened at the same time are ordered newest-created first.

**Follow-ups**

- An activity with a follow-up date is a follow-up. It stays open until it's marked done.
- **Overdue:** open, with a follow-up date before today.
- **Due soon:** open, with a follow-up date from today to 6 days after today. That's 7 days, today included.
- Later follow-ups show only on timelines.
- A follow-up can be marked done from the dashboard or from a timeline. On a timeline it can also be marked not done again.

### 2.4 Screens

**Layout**

- A sidebar on the left shows the name Accountable and the five sections: Dashboard, Organizations, Contacts, Deals and Pipeline. The current section is highlighted.
- At the bottom of the sidebar, under the sections, is a "Dark mode" switch. The sidebar is on every page, Page not found included, so the switch is too.
- Each page has a header with its title and its main action, such as "Add deal".
- **Addresses:**
  - `/` for the dashboard
  - `/organizations` and `/organizations/:id`
  - `/contacts` and `/contacts/:id`
  - `/deals` and `/deals/:id`
  - `/pipeline`
- An address that matches no page shows "Page not found", with a link to the dashboard.
- A table's search, sort, page and filter are kept in the address. Refresh, back and forward keep you on the same view.

**Tables (Organizations, Contacts and Deals)**

- Each table sits on a panel with a search box above it, and an "Add organization", "Add contact" or "Add deal" button.
- **Sorting:** click a column heading to sort by it, and click again to reverse. An arrow shows the direction. The default is Name, A to Z.
- **Search:** finds the text anywhere in the listed fields, ignoring case. It covers all records, starts a quarter of a second after typing stops, and goes back to page 1.
- **Paging:**
  - 25 rows a page, with 50 or 100 to choose from. A line such as "1–25 of 312" shows where you are.
  - While the next page loads, that line matches the rows still on screen, and the table is marked busy for screen readers.
  - A page left with no rows, such as after deleting the last row on the last page, or from an old link, moves to the last page that has rows. It replaces the address, so Back doesn't lead to the empty page.
- **Rows:** each row has Edit and Delete. Clicking a row opens the record.
- **Empty states:**
  - With no records: "No contacts yet", with the Add button.
  - With no matches: "No contacts match "acme"", with a way to clear the search.

| Table | Columns | Search covers |
|---|---|---|
| Organizations | Name, Industry, Website, Contacts (count), Deals (count) | Name, industry, website |
| Contacts | Name, Organization, Job title, Email, Phone, Status | Name, email, phone, job title, organization name |
| Deals | Name, Organization, Main contact, Stage, Value, Probability, Expected revenue, Close date | Name, organization name, main contact's name |

- **Contacts:** a status filter (All, Lead, Qualified, Customer) works together with the search.
- **Deals:** sorting by stage follows the pipeline order. A late deal's close date is shown in Raspberry's text shade (3.7), with a "Late" badge.

**Record pages**

- **Lists on record pages** show up to 100 records. When there are more, a line says so, such as "Showing 100 of 140". Contacts are sorted by name, and deals by close date, latest first.
- **Organization page:**
  - The organization's name, industry, website (as a link) and notes, with Edit and Delete.
  - Its contacts (name, job title, email, status), with "Add contact". The organization is filled in on the new contact.
  - Its deals (name, stage, value, close date, Late badge), with "Add deal". The organization is filled in on the new deal.
- **Contact page:**
  - The contact's status badge, email (opens email), phone, job title and organization (as a link), with Edit and Delete.
  - Their deals, with "Add deal". The contact and their organization are filled in on the new deal.
  - Their timeline, with "Log activity".
- **Deal page:**
  - The deal's organization and main contact (as links), stage, value, probability, expected revenue, and close date (with the Late badge if it applies), with Edit and Delete.
  - A stage control, with the six stages in order. The current stage is filled with its color. Clicking another stage moves the deal there, following the stage-change rules in 2.3, and a message says so: "Moved to Negotiation".
  - Its timeline, with "Log activity".

**Pipeline**

- **Header:** the number of open deals, their total value and their expected revenue. Under it, a slim pipeline strip shows how the open value splits across the stages (3.7).
- **Columns:** six, one per stage, in order.
  - Each column's header is filled with the stage's color and shows the stage name and an "Add deal" button.
  - Under the header: the number of cards, their total value, their expected revenue and the stage's usual probability.
  - The Won and Lost columns say "Closed in the last 30 days" in place of the probability.
- **Cards:** each card shows the deal name, organization, value and close date, plus a Late badge if it applies. Clicking a card, or pressing Enter on it, opens the deal.
- **Moving a card:** drag it to another column or within its column, and drop it anywhere.
  - The keyboard works too: Space picks the card up, the arrow keys move it and Space or Enter drops it.
  - All the figures update as soon as the card is dropped.
  - If saving fails, the card goes back to where it was and a message says "Couldn't move the deal. Try again."
- **Adding:** each column has an "Add deal" button that opens the deal form at that stage. The new card goes at the top of the column.
- **Scrolling:** each column scrolls on its own. On a narrow screen the board scrolls sideways.
- **Large boards:** the board shows every open deal, and its columns draw every card, not just the visible ones. It's meant to stay smooth with up to 1,000 cards. Beyond that, the Deals table is the better tool.

**Dashboard**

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
- **Open pipeline by stage:** the value, number of deals and expected revenue of each open stage, shown as one bar split in proportion to each stage's value (3.7).
- **Follow-ups:**
  - Two groups, Overdue (oldest first) and Due soon (soonest first).
  - Each follow-up shows its description, its contact or deal (as a link), its date and a "Mark done" checkbox.
  - Every overdue and due-soon follow-up is listed, with no limit.
- **Recent activity:** the 10 latest timeline entries, including stage changes, whose time isn't in the future. Each links to its contact or deal.
- **Hover:** each chart shows the exact figures when you hover over it. Tooltips give months in short, such as "Jul 2026". The pipeline strip's tooltip lists Open deals, Value and Expected revenue.
- **Screen readers:** the two monthly charts also have their figures in a table that only screen readers see.

**Logging activity and the timeline**

- **"Log activity"** opens a small form above the timeline with these fields:
  - Type: Note, Call or Email.
  - Description.
  - When it happened, which defaults to now.
  - Follow-up date, which is optional.
  - On a contact's page only, the deal the activity is tied to, which is optional.

  On a deal's page, the form also says that the activity will show on the main contact's timeline.
- **Each timeline entry shows:**
  - an icon for its type
  - the description
  - the date and time
  - a link to the other record it's linked to
  - its follow-up, as Overdue, "Due Dec 14" or Done, with a checkbox
  - a menu with Edit and Delete, except on stage-change entries
- **Long timelines:** a timeline shows its 50 newest entries. A "Show more" button loads the next 50.

**Forms and messages**

- **Forms:** adding and editing open in a dialog.
  - Required fields are marked.
  - Errors appear under the field, in plain words: "Enter a name".
  - Save is disabled while saving.
  - Esc or Cancel closes the dialog without saving.
- **Choosing an organization or contact:** you type to search, and the matches come from the server. The deal form lists the chosen organization's contacts first.
- **After a save:** a short message, such as "Deal added".
- **If the server can't be reached:** "Can't reach the Accountable server. Check that it's running, then try again.", with a Retry button.
- **If a record no longer exists:** "This deal doesn't exist. It may have been deleted.", with a link back to the list.

### 2.5 Sample data

The sample data is fixed. Every reset produces the same records, with dates counted back and forward from the day the data is created. Every name is made up. There are no real companies or people.

**Organizations:** 20, across 8 industries: software, manufacturing, healthcare, retail, logistics, financial services, education and hospitality.

**Contacts:** 60.
- Roughly a third each are leads, qualified contacts and customers.
- 4 have no organization.

**Deals:** 80, with values from $2,000 to $150,000.
- 24 won and 11 lost over the past 12 months, including at least 4 won and 2 lost in the last 30 days, so those columns aren't empty.
- 40 open deals with a close date, spread across the four open stages. Most are expected to close in the next 1 to 4 months, and 5 are already late.
- 5 more open deals with no close date.

**Activities:** 250, including the stage changes each deal went through.
- 8 follow-ups overdue.
- 8 follow-ups due in the next 7 days.
- 10 follow-ups due later.
- 6 follow-ups already done.

The sample data has every stage and every status, so every screen and chart has something to show.

### 2.6 Commands

| Command | What it does |
|---|---|
| `npm run dev` | Downloads the libraries if they're missing or out of date, starts the backend and the frontend, creates and seeds the database if it's new, and opens the dashboard in the browser |
| `npm run seed` | Resets the data to the sample data. It works while the app is running; refresh the browser afterwards |
| `npm test` | Runs the backend, frontend and end-to-end tests, all three even if one fails, then shows a table of each one's result. Fails if any test fails or is marked `.only`, or if unit test coverage is below 80% |
| `npm run check` | Runs every check in 2.7, then `npm test`, all of them even if one fails. Fails if any of them fails |
| `npm run check:quick` | The same, without the end-to-end tests |
| `npm run format` | Fixes the formatting of the frontend and the backend |

The commands are typed in a terminal in the project folder. Three programs are installed by hand first, once: Node.js 24 or later, uv, and Chrome or Edge (the end-to-end tests need Chrome). There's no separate `npm install` step. The first start needs an internet connection to download the libraries, and later starts work offline. `docs/STATUS.md` lists the programs and says how to run the app.

### 2.7 Quality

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
  - **reviewer** reviews a branch's changes, or a commit, against `docs/REVIEW.md` and reports its findings under Important, Should fix and Nits. It only reads files and runs commands that read, and a hook holds it to that (3.8).
  - **ui-check** opens the running app with the Playwright MCP server, takes a screenshot of each page in both modes, checks it against the brand skill and this spec, and reports what's broken or off-brand. Its screenshots go in `.playwright-mcp/`, which git ignores. It doesn't start the app or change the data.
- The tests use their own database, so running them never changes your data.
- An end-to-end test fails if the browser's console shows an error, an API request fails, or the page asks for anything from a host other than 127.0.0.1.
- Passing tests is necessary, but it isn't enough. The app is also used by hand in a real browser, the way a salesperson would, with each screen checked by eye in both modes and no errors in the browser's console.

## 3. Design

### 3.1 Architecture

```
Browser: the React app
    |  JSON over HTTP, /api/...
Vite dev server, port 5173  --proxies /api-->  FastAPI on uvicorn, port 8000  -->  SQLite file
```

- `npm run dev` first runs `scripts/ensure-installed.mjs`, which uses only what comes with Node.js. It runs `npm install` if `node_modules` is missing, or if `package.json`, `frontend/package.json` or `package-lock.json` has changed since the last install, and does nothing otherwise. The Python packages are installed by `uv run` the same way.
- `npm run dev` then uses `concurrently` to start uvicorn (through `uv run`) and Vite. Both listen only on 127.0.0.1. Vite opens the browser only once the API answers, and if either server can't start, both stop.
- Vite passes `/api` requests on to the backend, so the frontend and the API share one address and no CORS setup is needed.
- The database file is `data/accountable.db` at the repo root. The `*.db` rule in `.gitignore` already keeps it out of git. The environment variable `ACCOUNTABLE_DB_PATH` points the app at another file, and the tests use it.

### 3.2 Repo layout

```
package.json              root npm scripts; workspaces: ["frontend"]
pyproject.toml, uv.lock   the Python project; installs the package `accountable` in editable mode;
                          settings for ruff, ty and coverage
eslint.config.js          ESLint's rules
.prettierrc.json          Prettier's settings; .prettierignore lists what it leaves alone
lefthook.yml              the git pre-commit hook; `npm install` installs it
.github/workflows/ci.yml  GitHub Actions: gitleaks, then `npm run check:quick`, on every push to any branch
.claude/
  settings.json           Claude Code's permissions and hooks
  hooks/                  protect-env.mjs blocks edits to .env; check-on-stop.mjs runs
                          `npm run check:quick` when the agent finishes a turn;
                          reviewer-read-only.mjs lets the reviewer subagent run only commands that read
  agents/                 the two subagents: reviewer.md and ui-check.md (2.7)
scripts/
  ensure-installed.mjs    installs the libraries before `npm run dev` if they're missing or out of date
  gitleaks.mjs            downloads gitleaks once, then scans the history and the files on disk
backend/
  accountable/
    main.py               FastAPI app: routers, and on start: create tables, seed if the database is new
    db.py                 engine, connections, SQLite settings, one transaction per request
    tables.py             SQLAlchemy Core table definitions
    errors.py             the errors services raise, sent as 404, 409 or 422
    fields.py             shared field types and their checks, with errors in plain words
    stages.py             stage order, usual probabilities, open/closed
    clock.py              today() and now(), replaced in tests
    listing.py            search, sort and paging for the tables
    seed.py               sample data; `uv run python -m accountable.seed`
    organizations/        router.py, service.py, schemas.py
    contacts/             the same
    deals/                the same, plus board.py for card order and the pipeline
    activities/           the same
    dashboard/            the same
  tests/
frontend/
  src/
    api/                  fetch client, query client and query keys
    components/           what several features share: layout, DataTable, FormDialog, RecordLayout,
                          ConfirmDelete, ChartTip, badges, ...
    features/             organizations, contacts, deals, activities, pipeline, dashboard;
                          each with its pages, forms and api.ts
    lib/                  format.ts (money, dates, percent), stages.ts, deleteMessage.ts, forms.ts, notify.ts
    theme/                Mantine theme, the color tokens for both modes, fonts
    test/                 test setup, the MSW server and a render helper
e2e/
  playwright.config.ts
  fixtures.ts, helpers.ts
  *.spec.ts
```

**How the code is organized**

The code is grouped by feature, so a later area such as invoices becomes a new folder beside the others, and the shared files don't grow with it. These rules keep it that way:

- **Backend:**
  1. Routers only read the request and shape the response. The rules in 2.3 live in each feature's `service.py`.
  2. Service functions take a connection and plain values, and know nothing about HTTP. The seed, the tests, and later jobs or importers can all call them directly.
  3. Any service can query any table. When a change in one feature applies a rule that belongs to another, it calls that feature's service, so each rule is written once. For example, changing a deal's stage calls `contacts.service.make_customer` and `activities.service.add_stage_change`.
  4. Imports go one way, so there are no import loops. The dashboard can use any feature, and reuses the expected-revenue expression from deals. Deals can use contacts and activities. Organizations, contacts and activities don't import other features.
- **Frontend:**
  5. Each folder in `features/` holds one section's pages, forms and `api.ts`. `components/` holds only what several features share.
  6. A feature can use another feature's components. For example, the contact page uses the activities timeline, and the dashboard uses the pipeline strip.
- **Both sides:**
  7. No base classes, generic CRUD, repository layer or dependency-injection framework. Each service writes its SQLAlchemy Core queries directly. `listing.py` is the only shared query helper, because the three tables need the same search, sort and paging rules.
  8. No `index.ts` or `__init__.py` files that only re-export.

**Left out until there's a need for it:**

- A top-level split such as `crm/` and `erp/`. Organizations and contacts will be shared by sales and by invoicing, so the split isn't clear yet.
- API versioning (`/api/v1`). The frontend is the only client.
- TypeScript types generated from FastAPI's OpenAPI schema. Six features are few enough to type by hand, and the end-to-end tests catch any mismatch.
- One table file per feature. The tables link to each other, and Alembic will want a single `MetaData` later.

### 3.3 Data model

The tables are defined in SQLAlchemy Core, in `tables.py`, on one `MetaData`.
- Ids are integers.
- Foreign keys are enforced.
- Times are stored in UTC as ISO 8601.
- Dates are stored as `YYYY-MM-DD`.
- On start, the app creates any tables that are missing. There's no migration tool yet.

**organizations**
- `id`, `name`, `website`, `industry`, `notes`, `created_at`, `updated_at`

**contacts**
- `id`, `name`, `email`, `phone`, `job_title`, `created_at`, `updated_at`
- `organization_id`: links to organizations; set to empty when the organization is deleted
- `status`: one of `lead`, `qualified`, `customer`

**deals**
- `id`, `name`, `created_at`, `updated_at`
- `organization_id`: links to organizations; set to empty when the organization is deleted
- `contact_id`: links to contacts; set to empty when the contact is deleted
- `stage`: one of the six stages
- `value`: a whole number, 0 or more
- `probability`: a whole number from 0 to 100
- `close_date`: may be empty
- `position`: the card's place in its column
- `furthest_stage`: from New to Won

**activities**
- `id`, `description`, `occurred_at`, `created_at`, `updated_at`
- `type`: one of `note`, `call`, `email`, `stage_change`
- `logged_on`: `contact` or `deal`
- `contact_id`, `deal_id`: set to empty when the linked record is deleted
- `follow_up_date`: may be empty
- `done`
- `from_stage`, `to_stage`: filled in only for stage changes
- A check makes sure the record named in `logged_on` is always filled in.

**Deleting:** a delete first removes the activities logged on the record. The foreign keys then empty the remaining links. Each delete runs in a single transaction.

**Indexes** keep the lookups quick:
- contacts by organization and by status
- deals by organization, by contact, by stage and position, and by close date
- activities by contact and time, by deal and time, by follow-up date and done, and by time

### 3.4 API

Every endpoint is under `/api`, sends and receives JSON, and uses snake_case names.

**Errors** use FastAPI's `{"detail": ...}` shape:
- 404 when a record doesn't exist.
- 422 when validation fails, with one error per field, so the form can show each error under its field.
- 409 when someone tries to edit or delete a stage-change entry.

**List endpoints** take:
- `q`: the search text
- `sort`: a column from a fixed list
- `order`: `asc` or `desc`
- `page`: starting at 1
- `page_size`: 25, 50 or 100

They return `{items, total, page, page_size}`. Rows with an empty sort value go last, and ties are broken by id, so paging never skips or repeats a row.

| Method | Path | Notes |
|---|---|---|
| GET | `/api/organizations` | Sort by name, industry, website, contact_count or deal_count |
| GET | `/api/organizations/industries` | The industries in use, for suggestions |
| POST | `/api/organizations` | |
| GET | `/api/organizations/{id}` | Includes `contact_count` and `deal_count` for the delete message |
| PATCH, DELETE | `/api/organizations/{id}` | |
| GET | `/api/contacts` | Filter by `status` and `organization_id`. Sort by name, organization, job_title, email, phone or status |
| POST | `/api/contacts` | |
| GET | `/api/contacts/{id}` | Includes the organization, `deal_count` and `logged_activity_count` |
| PATCH, DELETE | `/api/contacts/{id}` | |
| GET | `/api/deals` | Filter by `organization_id` and `contact_id`. Sort by name, organization, contact, stage, value, probability, expected_revenue or close_date. Each item includes `expected_revenue`, `is_late`, and the organization's and contact's names |
| POST | `/api/deals` | Goes to the top of its column. Follows the Won and Lost rules in 2.3 |
| GET | `/api/deals/{id}` | Includes `logged_activity_count` |
| PATCH | `/api/deals/{id}` | Follows the stage-change rules if the stage changes |
| DELETE | `/api/deals/{id}` | |
| POST | `/api/deals/{id}/move` | Body: `{stage, before_deal_id}`. Places the deal just before that deal in the column; `null` means at the bottom. Follows the stage-change rules if the stage changes. Returns the deal, and the contact if it became a customer |
| GET | `/api/pipeline` | Each stage's cards and totals, and the open-deal totals |
| GET | `/api/activities` | One timeline: `contact_id` or `deal_id`, newest first, 50 at a time |
| POST | `/api/activities` | Body: `logged_on`, the record's id and the activity's fields |
| PATCH, DELETE | `/api/activities/{id}` | |
| GET | `/api/dashboard` | Everything on the dashboard, in one response |
| GET | `/api/health` | Lets the test runner know the server is up |

`/api/dashboard` returns:
- `today`
- `kpis`: revenue and deals won this month and last month, open value and count, and expected revenue
- `monthly`: 12 entries of `{month, revenue_won, deals_won}`
- `funnel`: 5 entries of `{stage, value, count}`
- `open_by_stage`: 4 entries of `{stage, value, expected_revenue, count}`
- `follow_ups`: `{overdue, due_soon}`
- `recent_activity`

The backend does all of this arithmetic in SQL.

### 3.5 Backend design

- **Routers and services:** routers only read requests and shape responses. The rules in 2.3 live in each feature's `service.py`, which knows nothing about HTTP. One function, `change_stage()` in `deals/service.py`, handles every stage change, and creating, editing and moving deals all call it. A PATCH applies its other fields first, so the stage-change entry links to the new main contact.
- **Transactions:** each request that changes data runs in a single transaction, which commits before the response goes out. FastAPI would otherwise commit only after the response was sent, and a request made straight after a save could miss it.
- **SQLite settings,** on every connection: `foreign_keys=ON`, `journal_mode=WAL` and `busy_timeout=5000`, so a reset can run while the app is reading.
- **Validation:** Pydantic does it, with the shared field types in `fields.py`. Text is trimmed, an empty optional field is stored as empty, not as a blank string, and errors are in plain words. An update passes on only the fields that were sent (`model_dump(exclude_unset=True)`). In an update model, a field that can't be empty has pydantic's `MISSING` as its default, so it can be left out but not sent as `null`.
- **Search:** case-insensitive, with SQLAlchemy's `ilike`. `%` and `_` in the search text are treated as plain characters.
- **Sorting:** each sort key maps to a fixed column or expression. Anything else is rejected.
- **Rounding:** expected revenue is summed as `value × probability` in whole numbers, then rounded half up once: `(sum + 50) // 100`. Python's `round()` would round 2.5 down to 2. The `value × probability` expression lives in `deals/service.py`, and the board and the dashboard reuse it. The frontend's board totals use the same rule.
- **Portable SQL:** no SQLite-only SQL, so the move to Postgres stays open (3.10). The dashboard works out the 12 month boundaries in Python and groups with a `CASE` expression on the close date, not SQLite's `strftime`. Dates and times use SQLAlchemy's `Date` and `DateTime` types. There's no `text()` SQL.
- **The clock:** `clock.today()` gives the computer's local date, and `clock.now()` the current time in UTC. Tests replace both to fix the date.
- **Seeding:**
  - On start, the app creates and seeds the database if the file is new.
  - `npm run seed` empties the tables and reseeds them in one transaction, leaving the file in place. Windows doesn't allow deleting a file that's in use, so this lets the reset work while the app is running.
  - The seed uses a fixed random seed, so the same data comes back each time.

### 3.6 Frontend design

| Need | Library |
|---|---|
| Components, forms, dialogs, date pickers, messages | Mantine (`core`, `hooks`, `form`, `dates`, `notifications`, `modals`) |
| Icons | Tabler Icons |
| Routing | React Router |
| Server data and caching | TanStack Query |
| Tables | TanStack Table, with the server doing the sorting and paging |
| Charts | Recharts |
| Drag and drop | dnd-kit (`core`, `sortable` and `utilities`) |
| Dates | Day.js |
| Fonts, bundled for offline use | Fontsource: Instrument Sans, Instrument Serif, JetBrains Mono |
| Unit tests | Vitest, Testing Library, user-event, MSW, jsdom; coverage with `@vitest/coverage-v8` |
| Linting and formatting | ESLint (`typescript-eslint`, `eslint-plugin-react-hooks`, `eslint-plugin-jsx-a11y-x`), Prettier, at the root |
| Running both servers | `concurrently` and `wait-on`, at the root |

- **Where state lives:** data from the server is kept by TanStack Query. A table's state lives in the address: `?q=&sort=&order=&page=&size=&status=`. There's no other global store.
- **Keeping views up to date:** each change refreshes the queries it affects. For example, moving a deal refreshes the deals list, the deal, its timelines, the pipeline and the dashboard. `api/keys.ts` holds every feature's query keys and which keys each change refreshes.
- **Dates:** date-only strings are read as local dates, through `parseDate` in `lib/format.ts`. `new Date('2026-12-11')` would read as UTC midnight and show the day before in the Americas. The dashboard sends its own `today`, and the frontend uses it.
- **The board:**
  - One sortable list per column, inside one dnd-kit `DndContext`. A column can take a drop even when it's empty.
  - The pointer sensor waits for a 5 px move, so a click still opens the card. The keyboard sensor uses `sortableKeyboardCoordinates`, and only Space picks a card up: dnd-kit would also use Enter, which opens the card here. While a card is held, its own Enter handler does nothing, since it runs before dnd-kit drops the card.
  - On a drop, the board updates its cache before the server answers. It works out the column and board totals again from that cache, and sets the new stage's usual probability, with the pure functions in `boardState.ts`. If the server returns an error, it puts back the saved snapshot. When the call settles, it refreshes the affected queries.
- **Mantine and the brand:**
  - Mantine's automatic text contrast is off, and the buttons, badges and tooltips have their own styles, so Mantine's defaults don't drift from the brand.
  - The brand colors are set with `cssVariablesResolver` in `theme/theme.ts`. Plain `:root` rules lose to Mantine's own. Mantine's `gray-7`, which it uses for secondary text, is Slate ink. In dark mode its secondary text is the dark mode's secondary ink (3.7).
  - The 14 px text size is set on `body`, not `html`. Mantine sizes its parts in rem and expects a 16 px root.
- **Colors and the two modes:**
  - Every color is a token: a CSS variable with a light value and a dark value. The values are defined once, in `theme/tokens.ts`, and set through `cssVariablesResolver` in `theme/theme.ts`. Mantine marks the mode on the page's root element (`data-mantine-color-scheme`), and the variables follow it.
  - No other file has a color value, apart from Mantine's color lists in `theme/theme.ts`. The CSS, the components, the logo, the charts and `lib/stages.ts` all use the variables. Recharts takes `var(--…)` for its fills and strokes.
  - Tokens are named by their job, such as the page, a panel, ink, secondary ink, grid lines, and each color's text shade and tint, so their values can differ between the modes. The brand's fill colors, Midnight and Sea Mist have one value in both modes.
  - The switching uses Mantine's own color scheme support, with no new library. `defaultColorScheme` is light, and `localStorageColorSchemeManager` saves the choice in the browser's local storage. Mantine's `dark` color list is replaced with the brand's dark surfaces, so its inputs, menus and dialogs match.
  - Mantine uses some steps of that list for more than one job: inputs and messages would get the same color. So inputs, unchecked checkboxes and the paging buttons get the panel color from a setting in `theme/theme.ts` or a rule in `theme/global.css`, and dialogs, menus and messages keep Midnight.
  - A few lines of inline script in `frontend/index.html` read the saved choice and set the mode on the root element before the app loads, so a page opened in dark mode doesn't show light first. A style beside the script gives a page marked dark `color-scheme: dark`, so until the app's colors arrive the browser draws a dark page, not a white one.
- **Vite:** `optimizeDeps.include` in `vite.config.ts` lists the libraries up front. Without it, Vite re-bundled one in the middle of a session and the page loaded two copies of React.
- **Shared code:**
  - One `DataTable` component gives all three tables their search, sortable headings, paging and row actions.
  - All formatting goes through `lib/format.ts`.
  - The stage list and probabilities, and which color tokens each stage uses, come from `lib/stages.ts`, which mirrors the backend's `stages.py`.
  - The delete messages come from `lib/deleteMessage.ts`.
  - The chart tooltips, on the dashboard and the board, all use `ChartTip`.

### 3.7 Visual design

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
- The "Dark mode" switch has its label beside it. It's off in light mode, with a Slate track (4.3:1 on the light page) and a white thumb (4.7:1). It's on in dark mode, with a Sea Green track (8.7:1 on the dark page) and a Midnight thumb (6.4:1), like the primary button.
- The deal page's stage control fills the current stage with its color. The text is Midnight on Marigold, Coral and Sea Green, and white bold 14 px on Slate, Cerulean (4.0:1) and Raspberry (3.6:1). That meets the "large or bold" rule above, though WCAG AA counts bold text as large only from 18.66 px.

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

### 3.8 Testing design

**Backend: pytest, with FastAPI's TestClient**
- Each test gets a fresh SQLite file, through `ACCOUNTABLE_DB_PATH`, and a fixed clock.
- The tests cover:
  - validation
  - every rule in 2.3: stage changes and probability, close date, becoming a customer, furthest stage, card order, the three delete rules, activity links and the follow-up windows
  - search, sort and paging
  - the dashboard's figures, checked against small data sets worked out by hand
  - that the sample data has the counts in 2.5, every stage, every status, overdue and due-soon follow-ups, and deals won and lost in the last 30 days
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
- The tests cover every section and every action in 2.4, the reset command, and the two error states.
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

### 3.9 Performance

- The server does the paging, searching, sorting, counting and dashboard arithmetic, using the indexes in 3.3.
- The board loads in one request, which returns only what the cards show.
- Cards and column totals are memoized, so a drag redraws only what changed.

### 3.10 Later

These choices keep the next steps open:
- SQLAlchemy Core with no SQLite-only SQL (3.5). Moving to Postgres on Supabase then changes the connection settings and adds a migration tool (Alembic).
- Times are stored in UTC.
- Every row has `created_at` and `updated_at`. Recording which user made each change will be a new column.
- The API sits under `/api`. On Render, FastAPI can serve the built frontend from the same address.
