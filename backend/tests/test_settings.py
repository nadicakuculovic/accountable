"""B1: the two modes and their settings (deployment.md, "Two modes")."""

import socket

# Loading libpq takes a quarter of a second, so it's done once, when the tests are collected.
import psycopg
import pytest
from accountable import db, local
from accountable.main import create_app
from accountable.settings import (
    DATABASE_URL,
    LOCAL,
    MODE_VARIABLE,
    RENDER_VARIABLE,
    SUPABASE,
    SUPABASE_PUBLISHABLE_KEY,
    SUPABASE_SETTINGS,
    SUPABASE_URL,
    Settings,
    SettingsError,
    load_settings,
)
from conftest import ALEX_RIVERA, sign_in
from fastapi.testclient import TestClient

MADE_UP = {
    DATABASE_URL: "postgresql://made-up:made-up@db.example.invalid:5432/postgres",
    SUPABASE_URL: "https://example-ref.supabase.co/",
    SUPABASE_PUBLISHABLE_KEY: "sb_publishable_made_up",
}
LOOPBACK = {"127.0.0.1", "::1"}


@pytest.fixture
def supabase_mode(monkeypatch):
    """No mode set, as on Render, and none of the three settings."""
    monkeypatch.delenv(MODE_VARIABLE)
    for name in SUPABASE_SETTINGS:
        monkeypatch.delenv(name, raising=False)


@pytest.fixture
def no_network(monkeypatch):
    """Any name lookup, or connection to anywhere but this computer, fails the test.
    asyncio itself connects over loopback on Windows."""
    connect = socket.socket.connect

    def loopback_only(sock: socket.socket, address) -> None:
        if not (isinstance(address, tuple) and address[0] in LOOPBACK):
            raise AssertionError(f"A test tried to reach {address}")
        connect(sock, address)

    def no_lookup(*args, **_kwargs):
        raise AssertionError(f"A test tried to look up {args[0]}")

    monkeypatch.setattr(socket.socket, "connect", loopback_only)
    monkeypatch.setattr(socket, "getaddrinfo", no_lookup)


def set_all(monkeypatch, values: dict[str, str]) -> None:
    for name, value in values.items():
        monkeypatch.setenv(name, value)


def test_supabase_mode_is_the_default_and_names_every_missing_setting(supabase_mode):
    with pytest.raises(SettingsError) as error:
        load_settings()
    assert "Missing: DATABASE_URL, SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY." in str(error.value)


def test_supabase_mode_names_only_what_is_missing(supabase_mode, monkeypatch):
    monkeypatch.setenv(DATABASE_URL, MADE_UP[DATABASE_URL])
    monkeypatch.setenv(SUPABASE_URL, "  ")
    with pytest.raises(SettingsError, match="Missing: SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY."):
        load_settings()
    monkeypatch.setenv(SUPABASE_URL, MADE_UP[SUPABASE_URL])
    with pytest.raises(SettingsError, match="Missing: SUPABASE_PUBLISHABLE_KEY."):
        load_settings()


def test_supabase_mode_reads_the_three_settings(supabase_mode, monkeypatch):
    set_all(monkeypatch, MADE_UP)
    assert load_settings() == Settings(
        mode=SUPABASE,
        database_url=MADE_UP[DATABASE_URL],
        supabase_url="https://example-ref.supabase.co",
        supabase_publishable_key="sb_publishable_made_up",
    )


def test_an_unknown_mode_is_refused(monkeypatch):
    monkeypatch.setenv(MODE_VARIABLE, "production")
    with pytest.raises(SettingsError, match="ACCOUNTABLE_MODE is 'production'"):
        load_settings()


def test_local_mode_refuses_to_start_on_render(monkeypatch):
    monkeypatch.setenv(RENDER_VARIABLE, "true")
    with pytest.raises(SettingsError, match="Local mode can't run on Render"):
        create_app()


def test_local_mode_ignores_the_supabase_settings_and_never_reaches_the_network(
    monkeypatch, db_file, engine, no_network
):
    set_all(monkeypatch, MADE_UP)
    assert load_settings() == Settings(mode=LOCAL)
    app = create_app()
    with TestClient(app) as client:
        engine = app.state.engine
        assert (engine.dialect.name, engine.url.database) == ("sqlite", str(db_file))
        assert client.get("/api/auth/config").json()["mode"] == LOCAL
        sign_in(client, ALEX_RIVERA.id)
        assert client.get("/api/organizations").status_code == 200


def test_the_postgres_engine_is_made_without_connecting(no_network):
    engine = db.engine_for(
        Settings(
            mode=SUPABASE,
            database_url=MADE_UP[DATABASE_URL],
            supabase_url=MADE_UP[SUPABASE_URL],
            supabase_publishable_key=MADE_UP[SUPABASE_PUBLISHABLE_KEY],
        )
    )
    assert engine.url.drivername == "postgresql+psycopg"
    assert engine.dialect.dbapi is psycopg
    assert engine.url.host == "db.example.invalid"
    # A pool of 5 with no overflow, each connection checked before use (deployment.md).
    assert engine.pool.size() == db.POOL_SIZE == 5
    assert engine.pool._max_overflow == 0
    assert engine.pool._pre_ping is True


@pytest.mark.parametrize(
    ("given", "used"),
    [
        ("postgresql://u:p@h:5432/d", "postgresql+psycopg://u:p@h:5432/d"),
        ("postgres://u:p@h:5432/d", "postgresql+psycopg://u:p@h:5432/d"),
        ("postgresql+psycopg://u:p@h:5432/d", "postgresql+psycopg://u:p@h:5432/d"),
    ],
)
def test_the_database_url_gets_the_psycopg_driver(given, used):
    assert db.psycopg_url(given) == used


def test_local_mode_uses_the_sqlite_file(db_file):
    engine = db.engine_for(Settings(mode=LOCAL))
    assert (engine.dialect.name, engine.url.database) == ("sqlite", str(db_file))
    engine.dispose()


def test_the_local_command_sets_local_mode_and_runs_the_factory(monkeypatch):
    monkeypatch.delenv(MODE_VARIABLE)
    runs = []
    monkeypatch.setattr(local.uvicorn, "run", lambda app, **options: runs.append((app, options)))
    local.main(["--port", "8001"])
    assert runs == [
        ("accountable.main:create_app", {"factory": True, "host": "127.0.0.1", "port": 8001})
    ]
    assert load_settings().mode == LOCAL
    local.main([])
    assert runs[-1][1]["port"] == 8000
