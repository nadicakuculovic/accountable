from datetime import UTC, date, datetime, timedelta

import pytest
from accountable import clock, db, tables
from accountable.main import create_app
from fastapi.testclient import TestClient

TODAY = date(2026, 12, 11)  # a Friday
# 10:00 local time on that day, stored as naive UTC.
NOW = datetime(2026, 12, 11, 10, 0).astimezone(UTC).replace(tzinfo=None)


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


@pytest.fixture
def db_file(tmp_path, monkeypatch):
    path = tmp_path / "test.db"
    monkeypatch.setenv("ACCOUNTABLE_DB_PATH", str(path))
    return path


@pytest.fixture
def engine(db_file):
    """A database file with empty tables. It exists before the app starts, so the app doesn't seed it."""
    engine = db.make_engine(db_file)
    tables.metadata.create_all(engine)
    yield engine
    engine.dispose()


@pytest.fixture
def client(engine):
    with TestClient(create_app()) as test_client:
        yield test_client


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
