import asyncio
import json

from accountable import db, seed, tables
from accountable.main import create_app
from conftest import ALEX_RIVERA, sign_in
from fastapi.testclient import TestClient
from sqlalchemy import func, select, text


def test_foreign_keys_and_wal_are_on(engine):
    with engine.connect() as conn:
        assert conn.execute(text("PRAGMA foreign_keys")).scalar() == 1
        assert conn.execute(text("PRAGMA journal_mode")).scalar() == "wal"
        assert conn.execute(text("PRAGMA busy_timeout")).scalar() == 5000


def test_a_new_file_is_created_and_seeded_on_start(db_file):
    assert not db_file.exists()
    with TestClient(create_app()) as client:
        assert client.get("/api/health").status_code == 200
        sign_in(client, ALEX_RIVERA.id)
        assert client.get("/api/organizations").json()["total"] == 20
    assert db_file.exists()


def test_the_default_path_and_its_folder(tmp_path, monkeypatch):
    monkeypatch.delenv("ACCOUNTABLE_DB_PATH", raising=False)
    assert str(db.db_path()).replace("\\", "/") == "data/accountable.db"
    nested = tmp_path / "a" / "b" / "file.db"
    engine = db.make_engine(nested)
    with engine.connect():
        pass
    engine.dispose()
    assert nested.parent.is_dir()


def test_an_existing_file_is_not_reseeded(client, make):
    org = make.org(name="Mine")
    # Start a second app on the same file, as a restart does.
    with TestClient(create_app()) as restarted:
        body = sign_in(restarted, ALEX_RIVERA.id).get("/api/organizations").json()
    assert body["total"] == 1
    assert body["items"][0]["id"] == org["id"]


def test_data_survives_a_new_engine_on_the_same_file(db_file, engine):
    with engine.begin() as conn:
        conn.execute(
            tables.organizations.insert().values(
                name="Kept",
                created_at=func.now(),
                updated_at=func.now(),
                **seed.BY_SAMPLE_DATA,
            )
        )
    engine.dispose()
    reopened = db.make_engine(db_file)
    with reopened.connect() as conn:
        assert conn.execute(select(tables.organizations.c.name)).scalars().all() == ["Kept"]
    reopened.dispose()


def test_a_failed_request_rolls_back(client, make):
    org = make.org()
    # A 422 raised after part of the change ran: nothing is kept.
    response = client.patch(
        f"/api/deals/{make.deal(organization_id=org['id'])['id']}",
        json={"name": "Changed", "contact_id": 999},
    )
    assert response.status_code == 422
    assert client.get("/api/deals", params={"q": "Changed"}).json()["total"] == 0


def test_a_write_is_committed_before_its_response_is_sent(client, engine):
    """The browser can ask again as soon as a response starts, so the commit has to come first."""
    body = json.dumps({"name": "Committed first"}).encode()
    seen_when_response_started = []

    async def call_app():
        done = asyncio.Event()
        messages = [{"type": "http.request", "body": body, "more_body": False}]

        async def receive():
            if messages:
                return messages.pop()
            await done.wait()
            return {"type": "http.disconnect"}

        async def send(message):
            if message["type"] == "http.response.start":
                # What any other request would see at this moment.
                with engine.connect() as conn:
                    count = conn.execute(
                        select(func.count()).select_from(tables.organizations)
                    ).scalar_one()
                seen_when_response_started.append((message["status"], count))
            elif not message.get("more_body"):
                done.set()

        scope = {
            "type": "http",
            "asgi": {"version": "3.0"},
            "http_version": "1.1",
            "method": "POST",
            "scheme": "http",
            "path": "/api/organizations",
            "raw_path": b"/api/organizations",
            "query_string": b"",
            "root_path": "",
            "headers": [
                (b"content-type", b"application/json"),
                (b"content-length", str(len(body)).encode()),
                (b"authorization", client.headers["Authorization"].encode()),
            ],
            "client": ("127.0.0.1", 50000),
            "server": ("127.0.0.1", 8000),
        }
        await client.app(scope, receive, send)

    asyncio.run(call_app())
    assert seen_when_response_started == [(201, 1)]
