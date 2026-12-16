# Sample data

Part of the spec. Read `docs/spec.md` first: it has the summary and the index of area files.

The sample data is fixed. Every reset produces the same records, with dates counted back and forward from the day the data is created. Every name is made up. There are no real companies or people.

**Who added it:** every sample record, the stage-change entries included, was added and last changed by "Sample data migration" (`users.md`). Loading the sample data adds that person to `users` if it isn't there yet.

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

## Seeding

- **On start,** the backend runs the migrations (`deployment.md`). If the database had no tables before they ran, it then loads the sample data, in the same transaction, so a first start that fails partway leaves nothing behind and the next start tries again.
- So a new local file gets the sample data, and so does Supabase, once, on the team's first start. A database that already has its tables never gets it again, even after every record is deleted.
- On Supabase the dates count from that first start, so the overdue and due-soon follow-ups age like real ones.
- **`npm run seed`** resets the local file, and only that: it runs in local mode and never touches Supabase. It brings the file up to date with the migrations, then empties every table, `users` included, and loads the sample data, in one transaction, leaving the file in place. Windows doesn't allow deleting a file that's in use, so this lets the reset work while the app is running.
- The seed uses a fixed random seed, so the same data comes back each time.
