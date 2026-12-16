# Deals

Part of the spec. Read `docs/spec.md` first: it has the summary and the index of area files. Deals are the potential sales, each with its stage, value, close date and timeline. The board is in `pipeline.md`.

## Record

| Field | Required | Rules |
|---|---|---|
| Name | Yes | 1 to 200 characters, trimmed |
| Organization | Yes, when created | Can be changed but not cleared by hand. It's empty only if its organization was deleted, and the deal can then be saved without one |
| Main contact | No | Any contact. Picking a contact who has an organization fills in the deal's organization if it's empty |
| Stage | Yes | New, Qualified, Proposal, Negotiation, Won or Lost |
| Value | Yes | Whole US dollars, from 0 to 1,000,000,000 |
| Probability of close | Yes | Whole percent, 0 to 100. Starts at the stage's usual probability |
| Close date | No | The expected close date while the deal is open, and the actual one once it's won or lost |

## Rules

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
4. The deal's furthest stage reached is updated. Lost never counts as further. The funnel uses it (`dashboard.md`).
5. The person who changed the stage becomes the deal's last changer, is recorded as having added the timeline entry, and, in rule 3, becomes the last changer of the contact who became a customer (`users.md`).

Moving a card within its own column doesn't change its stage, so none of this happens, and who last changed the deal stays as it was.

Creating a deal isn't a stage change, so no timeline entry is added. A deal created at Won or Lost does follow rules 2 and 3: an empty close date is set to today, and a deal created at Won makes its main contact a customer.

**Moving a deal back out of Won or Lost**

- The deal takes its new stage's usual probability, as with any stage change.
- It keeps its close date. If that date is before today, the deal shows as late until the date is changed.
- The main contact stays a customer.

**Late deals**

A deal is late when it's open and its close date is before today. A late deal has a "Late" badge in the Deals table, on its pipeline card and on its own page.

## Deleting

- The delete message: "Delete Website redesign? The 6 activities logged on this deal will be deleted."
- **Deleting a deal:**
  - Activities logged on the deal are deleted, including its stage-change entries.
  - Activities logged on a contact and tied to the deal stay on the contact, and are no longer tied to the deal.

## Screens

**Table** (the shared table behavior is in `app.md`)
- **Columns:** Name, Organization, Main contact, Stage, Value, Probability, Expected revenue, Close date
- **Search covers:** Name, organization name, main contact's name
- Sorting by stage follows the pipeline order. A late deal's close date is shown in Raspberry's text shade (`look.md`), with a "Late" badge.

**Deal page:**
- The deal's organization and main contact (as links), stage, value, probability, expected revenue, and close date (with the Late badge if it applies), with Edit and Delete.
- A stage control, with the six stages in order. The current stage is filled with its color. Clicking another stage moves the deal there, following the stage-change rules above, and a message says so: "Moved to Negotiation".
- Its timeline, with "Log activity".
- At the end of its details, who added it and who last changed it, with the dates (`users.md`).

## Data model

**deals**
- `id`, `name`, `created_at`, `updated_at`
- `created_by`, `updated_by`: link to users (`users.md`)
- `organization_id`: links to organizations; set to empty when the organization is deleted
- `contact_id`: links to contacts; set to empty when the contact is deleted
- `stage`: one of the six stages
- `value`: a whole number, 0 or more
- `probability`: a whole number from 0 to 100
- `close_date`: may be empty
- `position`: the card's place in its column
- `furthest_stage`: from New to Won

**Indexes** keep the lookups quick: deals by organization, by contact, by stage and position, and by close date.

## API

| Method | Path | Notes |
|---|---|---|
| GET | `/api/deals` | Filter by `organization_id` and `contact_id`. Sort by name, organization, contact, stage, value, probability, expected_revenue or close_date. Each item includes `expected_revenue`, `is_late`, and the organization's and contact's names |
| POST | `/api/deals` | Goes to the top of its column. Follows the Won and Lost rules above |
| GET | `/api/deals/{id}` | Includes `logged_activity_count`, and who added and last changed it |
| PATCH | `/api/deals/{id}` | Follows the stage-change rules if the stage changes |
| DELETE | `/api/deals/{id}` | |

Moving a deal on the board, `POST /api/deals/{id}/move`, is in `pipeline.md`.

## Backend

- **Stage changes:** one function, `change_stage()` in `deals/service.py`, handles every stage change, and creating, editing and moving deals all call it. A PATCH applies its other fields first, so the stage-change entry links to the new main contact. It takes the person's id and passes it on to `activities.service.add_stage_change` and `contacts.service.make_customer`, so every row the change touches records the same person.
- **Rounding:** expected revenue is summed as `value × probability` in whole numbers, then rounded half up once: `(sum + 50) // 100`. Python's `round()` would round 2.5 down to 2. The `value × probability` expression lives in `deals/service.py`, and the board and the dashboard reuse it. The frontend's board totals use the same rule.
