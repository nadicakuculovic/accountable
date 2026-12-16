# Activities

Part of the spec. Read `docs/spec.md` first: it has the summary and the index of area files. An activity is a note, call or email that happened, or needs to happen, with a contact or a deal, with an optional follow-up date. This file also covers timelines and follow-ups.

## Record

| Field | Required | Rules |
|---|---|---|
| Type | Yes | Note, Call or Email. Stage-change entries are a fourth type that only the app creates |
| Description | Yes | 1 to 5,000 characters |
| When it happened | Yes | Date and time. Defaults to now |
| Contact, deal | At least one | See "Activities and timelines" below |
| Follow-up date | No | A date |
| Done | No | Applies only to activities with a follow-up date. Starts as not done |

## Rules

**Activities and timelines**

- **An activity logged on a contact** is linked to that contact. It can also be tied to one of their deals, and then it shows on both timelines. "Their deals" means the deals where they are the main contact, and no other deal can be chosen.
- **An activity logged on a deal** is linked to the deal and, automatically, to the deal's main contact at that moment. It shows on both timelines. If the main contact changes later, the activity stays linked to the earlier contact.
- Each activity remembers which record it was logged on. That decides what happens to it when something is deleted (`contacts.md` and `deals.md`).
- **Editing an activity:** you can change its type, description, when it happened, follow-up date and done. If it was logged on a contact, you can also change which deal it's tied to. The record it was logged on can't be changed.
- **Stage-change entries** are written by the app and can't be edited or deleted. They show on the deal's timeline, on its main contact's timeline and in the dashboard's recent activity, and they're deleted with the deal. Each is recorded as added by the person who changed the stage.
- **Who changed an activity:** editing it, and marking a follow-up done or not done, from a timeline or the dashboard, makes that person its last changer (`users.md`).
- **A deal's timeline** shows every activity linked to the deal.
- **A contact's timeline** shows every activity linked to the contact, including the stage changes of deals they were the main contact for.
- **Timeline order:** newest first, by when the activity happened. Activities that happened at the same time are ordered newest-created first.

**Follow-ups**

- An activity with a follow-up date is a follow-up. It stays open until it's marked done.
- **Overdue:** open, with a follow-up date before today.
- **Due soon:** open, with a follow-up date from today to 6 days after today. That's 7 days, today included.
- Later follow-ups show only on timelines.
- A follow-up can be marked done from the dashboard or from a timeline. On a timeline it can also be marked not done again.

## Deleting

- The delete message: "Delete this call?"

## Screens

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
  - who added it and who last changed it: "Added by Alex Rivera · Last changed by Jordan Lee" (`users.md`)
  - a menu with Edit and Delete, except on stage-change entries
- **Long timelines:** a timeline shows its 50 newest entries. A "Show more" button loads the next 50.

## Data model

**activities**
- `id`, `description`, `occurred_at`, `created_at`, `updated_at`
- `created_by`, `updated_by`: link to users (`users.md`)
- `type`: one of `note`, `call`, `email`, `stage_change`
- `logged_on`: `contact` or `deal`
- `contact_id`, `deal_id`: set to empty when the linked record is deleted
- `follow_up_date`: may be empty
- `done`
- `from_stage`, `to_stage`: filled in only for stage changes
- A check makes sure the record named in `logged_on` is always filled in.

**Indexes** keep the lookups quick: activities by contact and time, by deal and time, by follow-up date and done, and by time.

## API

| Method | Path | Notes |
|---|---|---|
| GET | `/api/activities` | One timeline: `contact_id` or `deal_id`, newest first, 50 at a time. Each entry includes who added and last changed it |
| POST | `/api/activities` | Body: `logged_on`, the record's id and the activity's fields |
| PATCH, DELETE | `/api/activities/{id}` | |
