# Contacts

Part of the spec. Read `docs/spec.md` first: it has the summary and the index of area files. Contacts are the people we deal with, including leads and customers, each with a timeline.

## Record

| Field | Required | Rules |
|---|---|---|
| Name | Yes | 1 to 200 characters, trimmed |
| Email | No | Must look like an email address, up to 320 characters. Addresses at special-use domains such as `.test` are accepted; the sample data uses them |
| Phone | No | Free text up to 50 characters |
| Job title | No | Up to 200 characters |
| Organization | No | One organization |
| Status | Yes | Lead, Qualified or Customer. A new contact starts as Lead |

## Deleting

- The delete message: "Delete Maya Chen? This contact's 2 deals will stay, without a main contact. The 9 activities logged on this contact will be deleted."
- **Deleting a contact:**
  - Their deals stay, without a main contact.
  - Activities logged on the contact are deleted.
  - Activities logged on a deal and linked to the contact stay on the deal, and are no longer linked to the contact.

## Screens

**Table** (the shared table behavior is in `app.md`)
- **Columns:** Name, Organization, Job title, Email, Phone, Status
- **Search covers:** Name, email, phone, job title, organization name
- A status filter (All, Lead, Qualified, Customer) works together with the search.

**Contact page:**
- The contact's status badge, email (opens email), phone, job title and organization (as a link), with Edit and Delete.
- Their deals, with "Add deal". The contact and their organization are filled in on the new deal.
- Their timeline, with "Log activity".
- At the end of their details, who added the contact and who last changed it, with the dates (`users.md`). A contact who became a customer because a deal was won was last changed by whoever won it.

## Data model

**contacts**
- `id`, `name`, `email`, `phone`, `job_title`, `created_at`, `updated_at`
- `created_by`, `updated_by`: link to users (`users.md`)
- `organization_id`: links to organizations; set to empty when the organization is deleted
- `status`: one of `lead`, `qualified`, `customer`

**Indexes** keep the lookups quick: contacts by organization and by status.

## API

| Method | Path | Notes |
|---|---|---|
| GET | `/api/contacts` | Filter by `status` and `organization_id`. Sort by name, organization, job_title, email, phone or status |
| POST | `/api/contacts` | |
| GET | `/api/contacts/{id}` | Includes the organization, `deal_count`, `logged_activity_count`, and who added and last changed it |
| PATCH, DELETE | `/api/contacts/{id}` | |
