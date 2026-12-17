# Search

Part of the spec. Read `docs/spec.md` first: it has the summary and the index of area files. This file covers the search box in the top bar, which finds any organization, contact or deal from every page. Each table's own search is in `app.md`.

## Rules

- It matches part of a name, ignoring case: an organization's, a contact's or a deal's. "acme", "ACME" and "cme" all find Acme Logistics.
- The text is trimmed, and `%` and `_` in it are plain characters, as in the tables' search.
- The matches come in three groups: Organizations, Contacts and Deals. Each group shows up to 5. Names that start with the text come first, then the rest, each A to Z.
- It works the same on SQLite and Postgres (`architecture.md`, "Backend design").

## Screen

- **The box** is in the top bar on every page, with a search icon and the placeholder "Search organizations, contacts and deals". It has a button to clear it.
- **The dropdown** opens under the box once it has text, a quarter of a second after typing stops.
  - The groups come in the order Organizations, Contacts, Deals, each under its heading. A group with no matches is left out.
  - Each match shows its name, and under it, in secondary ink: an organization's industry; a contact's organization; a deal's organization and stage. An empty value is left out.
  - When a group has more than 5 matches, its last line, such as `See all contacts matching "acme"`, opens that section's table, searched for the same text. The table's search covers more fields (`app.md`), so it may find more.
  - With no matches at all: `No matches for "acme"`.
  - While new matches load, the last ones stay.
  - The dropdown ends above the bottom of the window. A longer list scrolls inside it, and the match picked with the arrow keys scrolls into view.
- **Opening a match:** click it, or move to it with the up and down arrow keys and press Enter. The arrow keys move through every match and "See all" line, across the groups. Opening one clears the box and closes the dropdown.
- **Closing:** Esc, or a click outside, closes the dropdown and leaves the text. Typing again opens it.
- **Screen readers:** the box is a combobox and the dropdown a listbox, with each group labeled, so the matches and the one picked are read out.
- The look of the box and the dropdown is in `look.md`.

## API

| Method | Path | Notes |
|---|---|---|
| GET | `/api/search` | `q`: the text. Returns `organizations`, `contacts` and `deals`, each as `{items, total}`, with up to 5 items |

- An organization item is `{id, name, industry}`, a contact `{id, name, organization_name}`, and a deal `{id, name, organization_name, stage}`.
- An empty `q` returns three empty groups.

## Backend

- `search/service.py` runs one query for each group, through the same escaping as `listing.py`. Each query is ordered by whether the name starts with the text, then by name, then by id, and stops at 5. A count gives the group's total.
- Search reads the three tables itself, as any service may (`architecture.md`, "How the code is organized"), and no other feature imports it.

## Speed

With 5,000 records in each table, `/api/search` answers within half a second on the local copy, like the tables' search (`app.md`, "General").
