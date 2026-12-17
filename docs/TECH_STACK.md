This project will use the following high level technical stack:

1. Node.js 26, the current LTS (24 or later works) / TypeScript for the frontend, using React and Vite, in `frontend/`
2. Python 3.12 for the backend using uv, with FastAPI, in `backend/`, with `pyproject.toml` and `uv.lock` at the repo root

The frontend gets its data from the backend's JSON API. The backend keeps the data in Supabase's Postgres database, using SQLAlchemy Core with no raw SQL and Alembic for the migrations, and fills it with the sample data when the database is new. The local copy and the tests use a SQLite file in its place.

Prefer popular, well-supported libraries to custom code, such as for the data tables, the charts and the drag-and-drop pipeline. Don't hand-roll what a mature library does well.

Supabase provides sign-in (Supabase Auth, through `@supabase/supabase-js` in the browser) and the database. The app is deployed to Render as one web service, where the backend also serves the built frontend (`render.yaml`). The local copy uses a stand-in sign-in with made-up teammates, so it never touches Supabase.

Commands are npm scripts in a `package.json` at the repo root, with `frontend/` as an npm workspace, so they work the same on Mac, Linux and Windows:

- `npm run dev` starts a local copy: the backend and the frontend together, with SQLite and the stand-in sign-in
- `npm start` builds the frontend and runs the app against Supabase, with the settings in `.env`
- `npm test` runs all the tests and fails if any test fails
- `npm run seed` resets the database to the sample data

`docs/STATUS.md` says how to run the app. `README.md` is the course's own guide, so leave it as it is.

Testing will cover:

1. Unit tests for the frontend, using Vitest
2. Unit tests for the backend, using pytest
3. End-to-end tests of the whole app in a browser, in `e2e/`, using Playwright Test (`@playwright/test`) with the installed Google Chrome. They start the app themselves, so `npm test` needs nothing else running.

The tests use a database of their own, so running them never changes your data.
