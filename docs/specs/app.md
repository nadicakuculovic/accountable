# App: general requirements, layout, tables and forms

Part of the spec. Read `docs/spec.md` first: it has the summary and the index of area files. This file covers what every screen shares.

## General

- **Running:** one command starts Accountable on Mac, Linux or Windows (`development.md`, "Commands").
- **Saving:** every change is saved as soon as it's made. Changes are still there after a browser refresh and after the app restarts.
- **Offline:** after the first start, the app works without an internet connection. No fonts, scripts or images are loaded from the internet.
- **Browsers:** the app works in current Chrome and Edge. Layouts are designed for 1280 px wide and up, and stay usable down to 1024 px.
- **Speed:** these targets are for a typical laptop with up to 5,000 records in each table. Searching, sorting and paging a table responds within half a second. The dashboard loads within a second. Dragging a card on the board feels instant.
- **Look:** every screen is sharp, modern and professional, and follows the brand, in both modes. The dashboard is visually stunning, with a line chart, a bar chart and a visual of the pipeline (`look.md`).
- **Light and dark mode:** in `look.md`.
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

## Records

Every record also has a created time and an updated time. These aren't shown, but some features use them.

Each record's fields are in its area file: `organizations.md`, `contacts.md`, `deals.md` and `activities.md`.

## Deleting

- Every delete asks first. The message says what will happen to the linked records. Counts of zero are left out.
- Each record's message, and what happens to its linked records, are in its area file.

## Layout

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

## Tables (Organizations, Contacts and Deals)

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

Each table's columns, and the fields its search covers, are in its area file.

## Record pages

- **Lists on record pages** show up to 100 records. When there are more, a line says so, such as "Showing 100 of 140". Contacts are sorted by name, and deals by close date, latest first.
- Each record's page is described in its area file.

## Forms and messages

- **Forms:** adding and editing open in a dialog.
  - Required fields are marked.
  - Errors appear under the field, in plain words: "Enter a name".
  - Save is disabled while saving.
  - Esc or Cancel closes the dialog without saving.
- **Choosing an organization or contact:** you type to search, and the matches come from the server. The deal form lists the chosen organization's contacts first.
- **After a save:** a short message, such as "Deal added".
- **If the server can't be reached:** "Can't reach the Accountable server. Check that it's running, then try again.", with a Retry button.
- **If a record no longer exists:** "This deal doesn't exist. It may have been deleted.", with a link back to the list.
