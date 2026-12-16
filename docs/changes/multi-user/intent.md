# Intent: sign-in, search and a user menu

## Problem

Accountable runs on one computer for one person. A team can't share it, nobody signs in, and there's no quick way to find a record.

## Proposed outcome

A small team shares one Accountable on the web. Everyone signs in and works on the same organizations, contacts and deals, and each record shows who added it. A search box in the top bar finds any organization, contact or deal, with the matches in a dropdown as you type. A menu under your initials holds the theme, light, dark or system, and signing out.

## Constraints

- The team's data lives in Postgres on Supabase, still through SQLAlchemy Core. `npm run dev` and the tests keep their own SQLite databases.
- `npm run dev` runs on the local SQLite file with a stand-in sign-in and made-up users, the same one the end-to-end tests use, so ui-check can check it and `npm run seed` resets only the local file. The stand-in can never run on Render. A separate command runs the built app against Supabase from .env, the way Render does.
- Sign-in uses Supabase Auth with an email and password. The browser holds only the publishable key. The backend checks the token on every request and takes the user from it, never from the request.
- There's no sign-up page. People are added in Supabase's dashboard.
- The settings live in .env as DATABASE_URL, SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY.
- Each organization, contact, deal and activity records who added it and who last changed it. Each organization, contact and deal page shows both, and so does each activity in its timeline.
- The sample data shows "Sample data migration" as who added it and who last changed it.
- A person's name is the display name on their Supabase user (its user metadata), which arrives in the token. If none is set, their email address is used. It gives the initials on the menu and the name on the records they add.
- The end-to-end tests and ui-check sign in without anyone's real password and never touch Supabase. CI needs no secrets.
- Search ignores case and works the same on SQLite and Postgres. The matches show in a dropdown under the box as you type, grouped as Organizations, Contacts and Deals, a few of each. Clicking one, or the arrow keys and Enter, opens the record.
- The theme moves from the dark mode button into the menu. System follows the device's setting. A browser that hasn't picked a theme opens in Light.
- The shared Accountable now needs an internet connection, for Supabase. `npm run dev` and the tests still run without one.
- The app deploys to Render's free plan as one web service: FastAPI serves the built frontend and the API, migrations run when it starts, and it answers at its onrender.com address. A render.yaml describes it, with the Supabase settings entered in Render, not written in the file.
- Every unit test, old and new, runs in under a second on this computer, because CI runs on a much slower machine.
- No new dependencies unless the plan makes the case for one.

## Not in this change

- Roles and permissions: everyone can do everything.
- Moving the data in the local SQLite file to Supabase. Supabase starts with the sample data.
- Signing in with Google, magic links or a password reset.

## Success criteria

1. npm run check passes and never touches Supabase, with or without the settings in .env.
2. Signed out, every page shows the sign-in screen and every API route refuses. Signed in, everything works as before.
3. Every record and activity shows who added it and who last changed it.
4. Search finds an organization, a contact and a deal by part of a name, in any case.
5. The menu's theme choice is remembered, System follows the device's setting, and a new browser opens in Light.
6. The built app runs on this computer the way Render runs it, signed in against Supabase.
7. `npm run dev` runs on the local SQLite file with the stand-in sign-in and never touches Supabase.
