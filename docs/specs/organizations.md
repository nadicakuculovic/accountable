# Organizations

Part of the spec. Read `docs/spec.md` first: it has the summary and the index of area files. Organizations are the companies we do business with, each with its contacts and deals.

## Record

| Field | Required | Rules |
|---|---|---|
| Name | Yes | 1 to 200 characters, trimmed |
| Website | No | Stored as typed. Shown as a link, with `https://` added if there's no scheme |
| Industry | No | Free text up to 100 characters. The form suggests industries already in use |
| Notes | No | Up to 5,000 characters, several lines |

## Deleting

- The delete message: "Delete Northwind Logistics? Its 4 contacts and 3 deals will stay, without an organization."
- **Deleting an organization:** its contacts and deals stay, without an organization.

## Screens

**Table** (the shared table behavior is in `app.md`)
- **Columns:** Name, Industry, Website, Contacts (count), Deals (count)
- **Search covers:** Name, industry, website

**Organization page:**
- The organization's name, industry, website (as a link) and notes, with Edit and Delete.
- Its contacts (name, job title, email, status), with "Add contact". The organization is filled in on the new contact.
- Its deals (name, stage, value, close date, Late badge), with "Add deal". The organization is filled in on the new deal.
- At the end of its details, who added it and who last changed it, with the dates (`users.md`).

## Data model

**organizations**
- `id`, `name`, `website`, `industry`, `notes`, `created_at`, `updated_at`
- `created_by`, `updated_by`: link to users (`users.md`)

## API

| Method | Path | Notes |
|---|---|---|
| GET | `/api/organizations` | Sort by name, industry, website, contact_count or deal_count |
| GET | `/api/organizations/industries` | The industries in use, for suggestions |
| POST | `/api/organizations` | |
| GET | `/api/organizations/{id}` | Includes `contact_count` and `deal_count` for the delete message, and who added and last changed it |
| PATCH, DELETE | `/api/organizations/{id}` | |
