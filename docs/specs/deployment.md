# Deployment: local mode, Supabase and Render

Part of the spec. Read `docs/spec.md` first: it has the summary and the index of area files. This file covers the two modes the backend runs in, the settings, the database on Supabase, the migrations, `npm start`, and the service on Render. Signing in is in `users.md`, and the commands are in `development.md`.

## Two modes

| | Local mode | Supabase mode |
|---|---|---|
| Used by | `npm run dev`, `npm run seed`, the tests, CI and ui-check | `npm start` and Render |
| Database | The local SQLite file, `data/accountable.db` | Postgres on Supabase, from `DATABASE_URL` |
| Sign-in | The stand-in, with made-up teammates (`users.md`) | Supabase Auth, with an email and password |
| Frontend | Served by Vite, on port 5173 | Built, and served by FastAPI with the API |
| Internet | Not needed after the first start | Needed, for Supabase |

- `ACCOUNTABLE_MODE=local` asks for local mode. The npm scripts and the tests set it. Without it, the backend runs in Supabase mode.
- In local mode the backend ignores `DATABASE_URL`, `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`, even when they're set, so nothing in local mode can reach Supabase.
- Local mode won't start where `RENDER` is set, which Render sets on every service, so the stand-in sign-in can never run on Render. It stops with a message saying so.
- Supabase mode won't start without all three settings, and says which are missing.
- Only `npm start` reads `.env`. `npm run dev`, `npm run seed`, `npm test` and `npm run check` don't, so they behave the same with or without it.
- `ACCOUNTABLE_DB_PATH` still points local mode at another SQLite file. The tests use it.

## Settings

| Name | What it is |
|---|---|
| `DATABASE_URL` | Supabase's session pooler connection string, on port 5432. The direct connection is IPv6 only on the free plan, and Render can't reach it |
| `SUPABASE_URL` | The project's address, `https://<project ref>.supabase.co` |
| `SUPABASE_PUBLISHABLE_KEY` | The publishable key, starting `sb_publishable_`. It's public by design: the browser gets it to sign in |

- On this computer they're in `.env` at the repo root, which git ignores and the coding agent can't read or edit. `.env.example` lists the three names with made-up values.
- On Render they're entered in the dashboard when the Blueprint is set up, and never written in `render.yaml`.
- No other secret is needed. The backend checks tokens with the project's public keys (`users.md`, "Backend").

## The database on Supabase

- Postgres, reached through the session pooler with the psycopg driver. The backend turns the `postgresql://` in `DATABASE_URL` into SQLAlchemy's `postgresql+psycopg://`.
- The backend keeps a small pool of 5 connections, and checks each one before using it, since the pooler closes idle connections.
- **Row-level security** is on for every table in the `public` schema, `alembic_version` included, with no policies. Supabase's Data API serves `public` to anyone with the publishable key, and with no policies it gives them nothing. The backend connects as the tables' owner, which row-level security doesn't restrict. Each migration that adds a table turns it on for that table.
- Supabase starts empty. The first start runs the migrations, which make the tables, then loads the sample data (`sample-data.md`). Nothing resets it after that: `npm run seed` resets only the local file.

## Migrations

- Alembic makes and changes the tables, in both modes. The migrations are in `backend/accountable/migrations/`, and match the tables in `tables.py`.
- They run when the backend starts, before it answers any request. On Render that's each deploy, and each time the service wakes.
- The same migrations run on SQLite and Postgres. They use Alembic's batch mode, since SQLite can't change a column in place, and the statements that turn on row-level security run only on Postgres.
- **The first two migrations:**
  1. The tables as they were before sign-in.
  2. `users`, the "Sample data migration" person, and `created_by` and `updated_by` on organizations, contacts, deals and activities. Records already there get "Sample data migration" as who added and last changed them.
- **A local file from before migrations,** which has the tables but no `alembic_version`, is marked as being at the first migration, then brought up to date. Its records stay, and get "Sample data migration" as who added and last changed them.

## `npm start`: the built app, as Render runs it

- It builds the frontend into `frontend/dist`, then starts the backend in Supabase mode, with the settings from `.env`, at http://127.0.0.1:8080. That port leaves 8000 and 5173 to `npm run dev`, so both can run at once.
- It runs the migrations against the real database on Supabase, and every change made in it is saved there.
- It stops with a plain message if `.env` is missing or lacks a setting.

## Serving the built frontend

- In Supabase mode, FastAPI serves the built frontend from `frontend/dist` beside the API, from the same address.
- A path under `/api` goes to the API, and an unknown one is a 404 in JSON, whatever the method. A file in `frontend/dist` is served as it is. Any other path gets `index.html`, so the app's own addresses, such as `/deals/12`, work on refresh.
- `index.html` is never cached. The other built files have a hash in their names, so they're cached for a year.

## Render

- One web service on Render's free plan, described in `render.yaml` at the repo root, a Render Blueprint.
- **Build:** installs the Python and npm packages, then builds the frontend.
- **Start:** uvicorn on Render's `PORT`, in Supabase mode. The migrations run as it starts.
- **Health check:** `/api/health`.
- **Region:** `frankfurt`, the Render region nearest the Supabase project, which is in `eu-west-1` (Ireland). Every query crosses between the two. The region can't be changed once the service exists.
- **Settings in `render.yaml`:**
  - `PYTHON_VERSION`, a 3.12 release, since Render's default Python is newer than `pyproject.toml` allows
  - `TZ=UTC`, the team's time zone. "Today" is the server's date (`app.md`). Render already runs on UTC, and setting it in the file keeps it that way whatever Render's default
  - the three Supabase settings, marked `sync: false`, so Render asks for their values when the Blueprint is set up
- **Deploys:** Render deploys `main` after each push, once CI has passed on it (`autoDeployTrigger: checksPass`). `render.yaml` has no `branch:` line, so the branch chosen when the Blueprint is set up is the one deployed.
- It answers at its `onrender.com` address, over HTTPS.
- **The free plan:** the service sleeps after 15 minutes without visits, and the next visit waits about a minute while it wakes.

## Speed

The speed targets in `app.md` are for the local copy. On Render, each request also goes to Supabase and back, and the free plan's server is small, so pages take longer there. Placing the service in the region nearest Supabase keeps that time down.
