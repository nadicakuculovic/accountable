# Users: sign-in, the user menu and who changed each record

Part of the spec. Read `docs/spec.md` first: it has the summary and the index of area files. This file covers signing in and out, the stand-in sign-in that `npm run dev` and the tests use, people's names and initials, the menu under your initials, and the record of who added and last changed each record. The two modes, local and Supabase, and the settings are in `deployment.md`.

## Who can sign in

- Each person on the team signs in with an email and a password, through Supabase Auth.
- Everyone can do everything. There are no roles or permissions.
- There's no sign-up page. People are added in Supabase's dashboard, under Authentication, then Users, and sign-ups are turned off there, so nobody can make their own account.
- There's no password reset, magic link or Google sign-in.

## Names and initials

- A person's name is the display name on their Supabase user: `display_name` in its user metadata, which arrives in the token. If it isn't set, their email address is their name.
- Their name shows in the menu under their initials, and on the records they add and change.
- Their initials are the first letters of the first and last words of their name, in capitals: Alex Rivera is AR. A one-word name gives one letter, and so does an email address.

## The sign-in screen

- Signed out, every address shows the sign-in screen, with no sidebar or top bar. The address stays as it is, so signing in opens the page that was asked for.
- The screen is one panel in the middle of the page. It has the logo and the name Accountable, the line "The team's customers and sales, in one place.", then "Sign in" as its heading, Email, Password and a "Sign in" button. Under the button: "No account? Ask whoever runs Accountable to add you."
- "Sign in" is disabled while signing in.
- **Errors**, in plain words:
  - "Enter your email" and "Enter your password", under the fields.
  - "Wrong email or password." when Supabase turns them down.
  - "Can't reach the sign-in service. Check your internet connection, then try again." when Supabase can't be reached.
- The look of the screen is in `look.md`.

## Staying signed in and signing out

- A browser stays signed in, through refreshes and restarts, until its person signs out. The session is kept in the browser's local storage, and its token is renewed before it runs out.
- **Sign out** is in the menu under your initials. It ends the session in that browser, drops every record the browser was holding, and shows the sign-in screen. The browser's other open tabs show the sign-in screen too.
- When a session can't be renewed, such as after the person was removed in Supabase, the next request is turned down and the browser shows the sign-in screen. A token lasts up to an hour, so a person removed in Supabase can keep working until theirs runs out.

## The stand-in sign-in

The local copy that `npm run dev` runs, and the tests, use a stand-in sign-in with made-up teammates, so they never touch Supabase and need nobody's real password (`deployment.md`, "Two modes").

- The sign-in screen shows "Sign in as", with a button for each made-up teammate showing their initials and name, in place of Email and Password. A line under them says "Local copy with sample data. No password needed."
- **The teammates:** Alex Rivera, Jordan Lee and Priya Natarajan, with email addresses at `accountable.test`.
- Choosing one signs in as them, with a token the backend makes. Everything after that works as with a real sign-in: the same token on every request, the same check, the same menu and Sign out.
- The end-to-end tests and ui-check sign in this way.
- The stand-in exists only in local mode, which won't run on Render.

## The user menu

- The right-hand end of the top bar has a round button with your initials. Its label for screen readers is your name.
- It opens a menu with:
  - your name, with your email address under it in secondary ink. When the name is the email address, it shows once.
  - **Theme:** Light, Dark and System, side by side, with the current one marked (`look.md`)
  - **Sign out**
- The keyboard works: Enter or Space opens it, the arrow keys move through it, and Esc closes it. A click outside closes it too.

## Who added and changed each record

**What's recorded**

- Each organization, contact, deal and activity records who added it and who last changed it, beside the times it was added and last changed.
- Who added a record never changes. Who last changed it is the person behind the latest change to its fields. When a record is added, the person who added it is also its last changer.
- A change that another change causes is credited to the person who made the first one. When a deal moves to another stage, by drag, form or the deal's page, the person who moved it:
  - becomes the deal's last changer
  - adds the stage-change entry
  - becomes the last changer of the main contact, if the deal is won and the contact becomes a customer
- These don't count as changes, so they leave who last changed a record as it was:
  - moving a card within its own column, which changes only the order on the board
  - a link that a delete empties, such as a deal losing its organization when the organization is deleted
- The sample data was added and last changed by "Sample data migration" (`sample-data.md`).
- Each person's name is saved from their token whenever they make a change, so the records show the name they had at their latest change.

**Where it shows**

- **On each organization, contact and deal page,** at the end of its details, two lines in secondary ink: "Added by Alex Rivera, Dec 11, 2026" and "Last changed by Jordan Lee, Dec 15, 2026". Both show even when nobody has changed the record since it was added.
- **On each timeline entry,** after its date and time: "Added by Alex Rivera · Last changed by Jordan Lee". Stage-change entries show who moved the deal.
- The tables, the board and the dashboard don't show them.

## Data model

**users**
- `id`: the person's Supabase user id, a UUID, as text. The stand-in teammates and "Sample data migration" have fixed ids of their own.
- `name`, `email` (empty for "Sample data migration"), `created_at`, `updated_at`
- People are never deleted from this table, so the records they added keep their names.

**On organizations, contacts, deals and activities**
- `created_by`, `updated_by`: link to `users`. Always filled in.

## API

The token check covers every route under `/api` except `/api/health` and the two marked "open" below, which the sign-in screen needs before anyone has signed in. None of the three returns any record.

| Method | Path | Notes |
|---|---|---|
| GET | `/api/auth/config` | Open. The mode, `local` or `supabase`. In Supabase mode, the Supabase URL and publishable key. In local mode, the teammates: `{id, name, email}` |
| POST | `/api/auth/stand-in` | Open, and in local mode only. Body: `{user_id}`, a teammate's id. Returns a token for them |
| GET | `/api/me` | The person signed in: `{id, name, email}` |

- Without a valid token, every other route answers 401 with `{"detail": "Sign in to continue."}`.
- The single-record responses (an organization, contact or deal) and each timeline entry include `created_at`, `updated_at`, `created_by` and `updated_by`, the last two as `{id, name}`.

## Backend

- **The token check** reads the `Authorization: Bearer` header. It checks the token's signature, that it hasn't run out and that its audience is `authenticated`. It then takes the person from the token: `sub` as the id, `email`, and the name from `user_metadata`. Nothing in the request's body, address or other headers can name the person.
- **In Supabase mode** the signature is checked against the project's public signing keys, from `SUPABASE_URL/auth/v1/.well-known/jwks.json`. The project signs its tokens with ES256, so no secret is needed. The backend fetches the keys when it first needs them, and again when a token names a key it doesn't have, at most once a minute, so a key that Supabase rotates in is picked up.
- **When the keys can't be fetched,** because Supabase is out of reach, the check answers 503 with `{"detail": "Can't reach the sign-in service. Try again."}`, not 401. The browser keeps its session and shows that message, so a short Supabase outage doesn't sign everyone out.
- **In local mode** the backend makes a signing key when it starts, signs the stand-in's tokens with it, and the same check reads them. So the end-to-end tests go through the real check. A stand-in token lasts 12 hours, and restarting the backend signs everyone out of the local copy.
- **Recording who:** each feature's router gets the person from the token check. Each service takes the person's id as a plain value and sets `created_by` and `updated_by`. Before a change is saved, the person's name and email from the token are saved in `users`.

## Frontend

- **`features/auth/`** holds the sign-in screen, the session and the user menu.
- **Before anything shows,** the app asks `/api/auth/config` which mode it's in, so one build works in both.
- **The session in Supabase mode** comes from `@supabase/supabase-js`, used for Auth only: signing in with a password, keeping and renewing the session, and signing out. It never reads or writes data, which all goes through Accountable's API. In local mode a stand-in session with the same shape takes its place.
- **The API client** adds the session's token to every request. A 401 ends the session and shows the sign-in screen.
- **Signing out** clears TanStack Query's cache, so the next person to use the browser sees nothing of the last one's data.
- **The name and initials:** the menu shows the name from `/api/me`, so the backend's rule decides it, and the initials are worked out from it in `features/auth/`.
