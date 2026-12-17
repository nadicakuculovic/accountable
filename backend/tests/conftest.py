import os
import shutil
import time
from collections.abc import Callable, Iterator
from datetime import UTC, date, datetime, timedelta
from pathlib import Path

import pytest
from accountable import clock, db, migrate
from accountable.auth.stand_in import TEAMMATES
from accountable.main import create_app
from accountable.settings import LOCAL, MODE_VARIABLE, RENDER_VARIABLE
from fastapi.testclient import TestClient

TODAY = date(2026, 12, 11)  # a Friday
# 10:00 local time on that day, stored as naive UTC.
NOW = datetime(2026, 12, 11, 10, 0).astimezone(UTC).replace(tzinfo=None)

ALEX_RIVERA = next(teammate for teammate in TEAMMATES if teammate.name == "Alex Rivera")

# Every unit test runs in under a second, five on GitHub's slower runner (development.md).
TIME_LIMIT_SECONDS = 5.0 if os.environ.get("CI") else 1.0
# Marks the speed tests, which build 5,000 rows a table: left out by default, and not timed.
SPEED = "speed"
SETUP_SECONDS = pytest.StashKey[float]()
# Session fixtures are made once for the whole run, in whichever test needs them first,
# so their time isn't that test's.
SESSION_FIXTURE_SECONDS = pytest.StashKey[float]()
SHARED_SETUP_SECONDS = pytest.StashKey[float]()


@pytest.hookimpl(wrapper=True)
def pytest_fixture_setup(fixturedef: pytest.FixtureDef, request: pytest.FixtureRequest):
    start = time.perf_counter()
    try:
        return (yield)
    finally:
        if fixturedef.scope == "session":
            stash = request.config.stash
            took = time.perf_counter() - start
            stash[SESSION_FIXTURE_SECONDS] = stash.get(SESSION_FIXTURE_SECONDS, 0.0) + took


@pytest.hookimpl(wrapper=True)
def pytest_runtest_setup(item: pytest.Item):
    before = item.config.stash.get(SESSION_FIXTURE_SECONDS, 0.0)
    try:
        return (yield)
    finally:
        after = item.config.stash.get(SESSION_FIXTURE_SECONDS, 0.0)
        item.stash[SHARED_SETUP_SECONDS] = after - before


@pytest.hookimpl(wrapper=True)
def pytest_runtest_makereport(item: pytest.Item, call: pytest.CallInfo):
    """Fails a test whose setup and body take longer than the limit, so pytest needs no plugin."""
    report = yield
    if report.when == "setup":
        item.stash[SETUP_SECONDS] = report.duration - item.stash.get(SHARED_SETUP_SECONDS, 0.0)
    elif report.when == "call" and report.passed and item.get_closest_marker(SPEED) is None:
        took = item.stash.get(SETUP_SECONDS, 0.0) + report.duration
        if took > TIME_LIMIT_SECONDS:
            report.outcome = "failed"
            report.longrepr = (
                f"Took {took:.2f} s, over the {TIME_LIMIT_SECONDS:g} s limit for a unit test."
            )
    return report


class FakeClock:
    def __init__(self):
        self.today_value = TODAY
        self.now_value = NOW

    def today(self) -> date:
        return self.today_value

    def now(self) -> datetime:
        return self.now_value

    def advance(self, **kwargs) -> None:
        self.now_value += timedelta(**kwargs)

    def set_today(self, value: date) -> None:
        self.now_value += datetime.combine(value, datetime.min.time()) - datetime.combine(
            self.today_value, datetime.min.time()
        )
        self.today_value = value


@pytest.fixture(autouse=True)
def fake_clock(monkeypatch) -> FakeClock:
    fake = FakeClock()
    monkeypatch.setattr(clock, "today", fake.today)
    monkeypatch.setattr(clock, "now", fake.now)
    return fake


@pytest.fixture(autouse=True)
def db_file(tmp_path, monkeypatch) -> Path:
    """Every test runs in local mode, on a file of its own that doesn't exist yet. Local mode
    ignores the Supabase settings, so a .env can't change what the tests do."""
    monkeypatch.setenv(MODE_VARIABLE, LOCAL)
    monkeypatch.delenv(RENDER_VARIABLE, raising=False)
    path = tmp_path / "test.db"
    monkeypatch.setenv("ACCOUNTABLE_DB_PATH", str(path))
    return path


@pytest.fixture(scope="session")
def migrated_template(tmp_path_factory) -> Path:
    """A file brought up to date with the migrations, once for the run. In pytest's own temp
    folder, so runs side by side don't share it."""
    path = tmp_path_factory.mktemp("template") / "migrated.db"
    engine = db.make_engine(path)
    with migrate.upgraded(engine):
        pass
    # Closing the last connection folds the write-ahead log into the file, so it copies whole.
    engine.dispose()
    return path


@pytest.fixture
def engine(db_file, migrated_template):
    """A file with up-to-date, empty tables. It exists before the app starts, so the app
    doesn't seed it."""
    shutil.copyfile(migrated_template, db_file)
    engine = db.make_engine(db_file)
    yield engine
    engine.dispose()


def sign_in(test_client: TestClient, teammate_id: str) -> TestClient:
    """Signs in through the stand-in, so every request goes through the real token check."""
    response = test_client.post("/api/auth/stand-in", json={"user_id": teammate_id})
    assert response.status_code == 200, response.text
    test_client.headers["Authorization"] = f"Bearer {response.json()['access_token']}"
    return test_client


@pytest.fixture
def client(engine) -> Iterator[TestClient]:
    """Signed in as Alex Rivera."""
    with TestClient(create_app()) as test_client:
        yield sign_in(test_client, ALEX_RIVERA.id)


@pytest.fixture
def client_as(client) -> Iterator[Callable[[str], TestClient]]:
    """`client_as(teammate_id)` gives another client on the same app, signed in as them."""
    others: list[TestClient] = []

    def signed_in_as(teammate_id: str) -> TestClient:
        # Not entered with `with`: the first client already started the app.
        other = sign_in(TestClient(client.app), teammate_id)
        others.append(other)
        return other

    yield signed_in_as
    for other in others:
        other.close()


class Make:
    """Small factories that create records through the API."""

    def __init__(self, client: TestClient):
        self.client = client
        self.counter = 0

    def _name(self, prefix: str) -> str:
        self.counter += 1
        return f"{prefix} {self.counter}"

    def _post(self, path: str, body: dict) -> dict:
        response = self.client.post(path, json=body)
        assert response.status_code == 201, response.text
        return response.json()

    def org(self, **fields) -> dict:
        return self._post("/api/organizations", {"name": self._name("Org"), **fields})

    def contact(self, **fields) -> dict:
        return self._post("/api/contacts", {"name": self._name("Contact"), **fields})

    def deal(self, **fields) -> dict:
        if "organization_id" not in fields:
            fields["organization_id"] = self.org()["id"]
        body = {"name": self._name("Deal"), "stage": "new", "value": 1000, **fields}
        return self._post("/api/deals", body)

    def activity(self, **fields) -> dict:
        body = {"type": "note", "description": self._name("Note"), **fields}
        if "logged_on" not in body:
            body["logged_on"] = (
                "deal" if "deal_id" in fields and "contact_id" not in fields else "contact"
            )
        return self._post("/api/activities", body)


@pytest.fixture
def make(client) -> Make:
    return Make(client)
