"""Brings a database up to date with the migrations in `migrations/` (deployment.md, "Migrations").

`upgraded(engine)` runs them at the start of one transaction, so the caller can load the
sample data in the same one, and a first start that fails partway leaves nothing behind.
"""

import sqlite3
from collections.abc import Generator
from contextlib import contextmanager
from functools import cache
from pathlib import Path
from typing import cast

from alembic import command, op
from alembic.config import Config
from alembic.runtime.migration import MigrationContext
from alembic.script import ScriptDirectory
from sqlalchemy import Connection, Engine, inspect

MIGRATIONS = Path(__file__).parent / "migrations"
HEAD = "head"
# The tables as they were before migrations. A local file from then is marked as being here.
BEFORE_MIGRATIONS = "0001"
FIRST_TABLE = "organizations"
VERSION_TABLE = "alembic_version"
SQLITE = "sqlite"
POSTGRES = "postgresql"


class BrokenLinks(Exception):
    """A row links to a row that isn't there, which SQLite let through with foreign keys off."""


def config() -> Config:
    """Alembic's settings, with no alembic.ini: the scripts' folder is all it needs."""
    alembic_config = Config()
    alembic_config.set_main_option("script_location", str(MIGRATIONS))
    return alembic_config


@cache
def scripts() -> ScriptDirectory:
    """Read once per process, so a start on an up-to-date database doesn't read them again."""
    return ScriptDirectory.from_config(config())


@contextmanager
def upgraded(engine: Engine) -> Generator[tuple[Connection, bool]]:
    """One transaction, with the database brought up to date at its start.

    Gives its connection, and whether the database had no tables before. It commits when
    the block ends, and rolls everything back if the block fails.
    """
    with engine.connect() as conn, _one_transaction(conn):
        yield conn, upgrade(conn)


def upgrade(conn: Connection) -> bool:
    """Brings the database up to date, and says whether it had no tables before."""
    existing = set(inspect(conn).get_table_names())
    context = MigrationContext.configure(conn)
    if FIRST_TABLE in existing and VERSION_TABLE not in existing:
        context.stamp(scripts(), BEFORE_MIGRATIONS)
    if set(context.get_current_heads()) != set(scripts().get_heads()):
        alembic_config = config()
        alembic_config.attributes["connection"] = conn
        command.upgrade(alembic_config, HEAD)
    return not existing & {FIRST_TABLE, VERSION_TABLE}


def enable_row_level_security(*table_names: str) -> None:
    """For a migration that adds a table. Supabase's Data API serves the public schema to
    anyone with the publishable key, and row-level security with no policies gives them
    nothing. SQLite has no such thing."""
    if op.get_context().dialect.name != POSTGRES:
        return
    for name in table_names:
        op.execute(f"ALTER TABLE {name} ENABLE ROW LEVEL SECURITY")


@contextmanager
def _one_transaction(conn: Connection) -> Generator[None]:
    if conn.dialect.name != SQLITE:
        # Postgres runs table changes inside the transaction.
        with conn.begin():
            yield
        return
    with _sqlite_transaction(conn):
        yield


@contextmanager
def _sqlite_transaction(conn: Connection) -> Generator[None]:
    """Python's sqlite3 commits each table change on its own (R3), and SQLite ignores
    `foreign_keys` inside a transaction, where copying a table would empty the links to it
    (R2). So: foreign keys off first, then one real transaction from BEGIN, with the links
    checked before it commits."""
    driver = cast(sqlite3.Connection, conn.connection.driver_connection)
    default_isolation = driver.isolation_level
    # sqlite3 stops opening and committing transactions itself; BEGIN below opens the one.
    driver.isolation_level = None
    driver.execute("PRAGMA foreign_keys=OFF")
    try:
        with conn.begin():
            conn.exec_driver_sql("BEGIN")
            yield
            _check_links(conn)
    finally:
        driver.execute("PRAGMA foreign_keys=ON")
        driver.isolation_level = default_isolation


def _check_links(conn: Connection) -> None:
    broken = conn.exec_driver_sql("PRAGMA foreign_key_check").all()
    if broken:
        raise BrokenLinks(f"Rows link to rows that aren't there: {broken[:10]}")
