"""The engine, SQLite in local mode and Postgres in Supabase mode, and one transaction per request."""

import os
from collections.abc import Iterator
from pathlib import Path

from fastapi import Depends, Request
from sqlalchemy import Connection, Engine, create_engine, event

from accountable.settings import Settings

DEFAULT_PATH = "data/accountable.db"

# Supabase gives a postgresql:// address. SQLAlchemy would take that to mean psycopg2.
POSTGRES_SCHEMES = ("postgresql://", "postgres://")
PSYCOPG_SCHEME = "postgresql+psycopg://"
# Supabase's free plan caps the pooler's connections, so a small pool and no overflow.
POOL_SIZE = 5


def engine_for(settings: Settings) -> Engine:
    """The local SQLite file in local mode, or Postgres on Supabase."""
    if settings.is_local:
        return make_engine()
    return make_postgres_engine(settings.database_url)


def psycopg_url(database_url: str) -> str:
    for scheme in POSTGRES_SCHEMES:
        if database_url.startswith(scheme):
            return PSYCOPG_SCHEME + database_url.removeprefix(scheme)
    return database_url


def make_postgres_engine(database_url: str) -> Engine:
    """Made without connecting. The pooler closes idle connections, so each is checked before use."""
    return create_engine(
        psycopg_url(database_url),
        pool_size=POOL_SIZE,
        max_overflow=0,
        pool_pre_ping=True,
    )


def db_path() -> Path:
    return Path(os.environ.get("ACCOUNTABLE_DB_PATH") or DEFAULT_PATH)


def make_engine(path: Path | str | None = None) -> Engine:
    """The SQLite file, for local mode and the tests."""
    path = Path(path) if path is not None else db_path()
    path.parent.mkdir(parents=True, exist_ok=True)
    engine = create_engine(
        f"sqlite:///{path}",
        connect_args={"check_same_thread": False},
    )

    @event.listens_for(engine, "connect")
    def _sqlite_settings(dbapi_connection, _record):
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.execute("PRAGMA journal_mode=WAL")
        cursor.execute("PRAGMA busy_timeout=5000")
        cursor.close()

    return engine


def get_conn(request: Request) -> Iterator[Connection]:
    """One transaction per request, rolled back on any error. Use it through `TRANSACTION`."""
    engine: Engine = request.app.state.engine
    with engine.begin() as conn:
        yield conn


# By default FastAPI runs the code after `yield`, here the commit, only after the
# response has been sent. The browser could then ask again before the write was
# committed and miss it, and a failed commit would still have answered 201.
# Scope "function" commits before the response goes out.
TRANSACTION = Depends(get_conn, scope="function")
