"""B2: the migrations, on SQLite and rendered for Postgres (deployment.md, "Migrations")."""

import io
import re

import pytest
from accountable import db, migrate, seed, tables
from accountable.main import create_app
from alembic import command
from alembic.autogenerate import compare_metadata
from alembic.runtime.migration import MigrationContext
from conftest import ALEX_RIVERA, NOW, sign_in
from fastapi.testclient import TestClient
from sqlalchemy import CheckConstraint, insert, inspect, select, text

RECORD_TABLES = (tables.organizations, tables.contacts, tables.deals, tables.activities)


@pytest.fixture
def new_engine(db_file):
    """A file that doesn't exist yet."""
    engine = db.make_engine(db_file)
    yield engine
    engine.dispose()


def differences(engine) -> list:
    """What Alembic finds between the file and tables.py, CHECK constraints included, which
    its own comparison leaves out."""
    with engine.connect() as conn:
        found = compare_metadata(MigrationContext.configure(conn), tables.metadata)
        checks = {
            table.name: {check["name"] for check in inspect(conn).get_check_constraints(table.name)}
            for table in tables.metadata.sorted_tables
        }
    expected = {
        table.name: {c.name for c in table.constraints if isinstance(c, CheckConstraint)}
        for table in tables.metadata.sorted_tables
    }
    return found + ([("checks", checks, expected)] if checks != expected else [])


def test_a_new_file_brought_up_to_date_matches_tables_py(new_engine):
    with migrate.upgraded(new_engine) as (_conn, is_new):
        assert is_new
    assert differences(new_engine) == []
    with new_engine.connect() as conn:
        assert conn.execute(text("PRAGMA foreign_keys")).scalar() == 1


def test_an_up_to_date_file_is_not_new_and_nothing_runs(engine, monkeypatch):
    monkeypatch.setattr(command, "upgrade", lambda *_args: pytest.fail("migrations ran"))
    with migrate.upgraded(engine) as (_conn, is_new):
        assert not is_new


def make_file_from_before_migrations(engine) -> dict[str, int]:
    """The four tables as they were, with no alembic_version, and a row in each, linked."""
    alembic_config = migrate.config()
    with engine.begin() as conn:
        alembic_config.attributes["connection"] = conn
        command.upgrade(alembic_config, migrate.BEFORE_MIGRATIONS)
        conn.execute(text("DROP TABLE alembic_version"))
    times = {"created_at": NOW, "updated_at": NOW}
    with engine.begin() as conn:
        org = conn.execute(insert(tables.organizations).values(name="Kept", **times)).lastrowid
        contact = conn.execute(
            insert(tables.contacts).values(name="Kept", organization_id=org, **times)
        ).lastrowid
        deal = conn.execute(
            insert(tables.deals).values(
                name="Kept",
                organization_id=org,
                contact_id=contact,
                stage="new",
                value=1000,
                probability=5,
                furthest_stage="new",
                **times,
            )
        ).lastrowid
        conn.execute(
            insert(tables.activities).values(
                type="note",
                description="Kept",
                occurred_at=NOW,
                logged_on="deal",
                contact_id=contact,
                deal_id=deal,
                **times,
            )
        )
    return {"organization": org, "contact": contact, "deal": deal}


def test_a_file_from_before_migrations_keeps_every_row_and_link(new_engine):
    ids = make_file_from_before_migrations(new_engine)
    with migrate.upgraded(new_engine) as (_conn, is_new):
        assert not is_new
    assert differences(new_engine) == []
    with new_engine.connect() as conn:
        contact = conn.execute(select(tables.contacts)).mappings().one()
        deal = conn.execute(select(tables.deals)).mappings().one()
        activity = conn.execute(select(tables.activities)).mappings().one()
        credited = {
            table.name: conn.execute(select(table.c.created_by, table.c.updated_by)).all()
            for table in RECORD_TABLES
        }
    # Copying a table with foreign keys on would have emptied these (R2).
    assert contact["organization_id"] == ids["organization"]
    assert (deal["organization_id"], deal["contact_id"]) == (ids["organization"], ids["contact"])
    assert (activity["contact_id"], activity["deal_id"]) == (ids["contact"], ids["deal"])
    person = seed.SAMPLE_DATA_PERSON_ID
    assert credited == {table.name: [(person, person)] for table in RECORD_TABLES}


def test_the_migrations_go_back_down_to_nothing(engine):
    alembic_config = migrate.config()
    with engine.begin() as conn:
        alembic_config.attributes["connection"] = conn
        command.downgrade(alembic_config, "base")
    with engine.connect() as conn:
        assert inspect(conn).get_table_names() == [migrate.VERSION_TABLE]


def test_the_migrations_render_as_postgres_sql_with_row_level_security_everywhere():
    """Offline, without a database: catches SQL that Postgres's dialect can't produce."""
    alembic_config = migrate.config()
    alembic_config.output_buffer = io.StringIO()
    alembic_config.set_main_option("sqlalchemy.url", "postgresql+psycopg://")
    command.upgrade(alembic_config, migrate.HEAD, sql=True)
    sql = alembic_config.output_buffer.getvalue()

    made = set(re.findall(r"CREATE TABLE (\w+)", sql))
    secured = set(re.findall(r"ALTER TABLE (\w+) ENABLE ROW LEVEL SECURITY", sql))
    assert made == {table.name for table in tables.metadata.sorted_tables} | {"alembic_version"}
    assert secured == made
    assert "_alembic_tmp" not in sql  # Postgres changes columns in place, with no table copies
    for table in RECORD_TABLES:
        for column in ("created_by", "updated_by"):
            assert f"ALTER TABLE {table.name} ALTER COLUMN {column} SET NOT NULL" in sql
            assert f"CONSTRAINT {table.name}_{column}_fkey FOREIGN KEY({column})" in sql
    assert f"'{seed.SAMPLE_DATA_PERSON_ID}', '{seed.SAMPLE_DATA_PERSON_NAME}'" in sql


def organization_total(client: TestClient) -> int:
    return sign_in(client, ALEX_RIVERA.id).get("/api/organizations").json()["total"]


def test_a_database_with_its_tables_never_gets_the_sample_data_even_with_no_records(engine):
    """As after every record is deleted. A new one gets it: test_db.py."""
    with TestClient(create_app()) as client:
        assert organization_total(client) == 0


def test_a_first_start_whose_seed_fails_leaves_no_tables(db_file, monkeypatch):
    def fail(_conn):
        raise RuntimeError("The seed failed partway")

    monkeypatch.setattr(seed, "load_sample_data", fail)
    with pytest.raises(RuntimeError, match="partway"), TestClient(create_app()):
        pass
    # So the next start finds a new database, and tries again.
    engine = db.make_engine(db_file)
    with engine.connect() as conn:
        assert inspect(conn).get_table_names() == []
    engine.dispose()


def test_broken_links_stop_the_upgrade_and_nothing_is_kept(engine):
    with pytest.raises(migrate.BrokenLinks), migrate.upgraded(engine) as (conn, _is_new):
        conn.execute(
            insert(tables.contacts).values(
                name="Orphan",
                organization_id=999,
                created_at=NOW,
                updated_at=NOW,
                **seed.BY_SAMPLE_DATA,
            )
        )
    with engine.connect() as conn:
        assert conn.execute(select(tables.contacts)).all() == []
