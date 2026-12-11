"""The database file, the engine and one transaction per request."""

import os
from collections.abc import Iterator
from pathlib import Path

from fastapi import Depends, Request
from sqlalchemy import Connection, Engine, create_engine, event

DEFAULT_PATH = "data/accountable.db"


def db_path() -> Path:
    return Path(os.environ.get("ACCOUNTABLE_DB_PATH") or DEFAULT_PATH)


def make_engine(path: Path | str | None = None) -> Engine:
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
