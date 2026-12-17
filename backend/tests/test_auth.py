"""Signing in: every route refuses without a token, and the auth routes (users.md, "API")."""

import re
import socket
from dataclasses import asdict

import pytest
from accountable.auth.stand_in import TEAMMATES
from accountable.main import create_app
from accountable.settings import SUPABASE, Settings
from fastapi.routing import APIRoute, iter_route_contexts
from fastapi.testclient import TestClient

SIGN_IN = {"detail": "Sign in to continue."}
OPEN_ROUTES = {"/api/health", "/api/auth/config", "/api/auth/stand-in"}
SENDS_A_BODY = {"POST", "PATCH", "PUT"}
SUPABASE_SETTINGS = Settings(
    mode=SUPABASE,
    database_url="postgresql://made-up:made-up@db.invalid/made-up",
    supabase_url="https://example-ref.supabase.co",
    supabase_publishable_key="sb_publishable_made_up",
)
LOOPBACK = {"127.0.0.1", "::1", "localhost"}


def api_routes(app) -> list[tuple[str, str]]:
    """Every method and path under /api, routers' routes included."""
    routes = []
    for route in iter_route_contexts(app.routes):
        path = route.path or ""
        if isinstance(route.original_route, APIRoute) and path.startswith("/api"):
            routes += [(method, path) for method in sorted(route.methods or ())]
    return routes


def test_every_route_refuses_without_a_token(client):
    """The routes are read from the app, so a route added later is checked too."""
    routes = api_routes(client.app)
    assert OPEN_ROUTES <= {path for _method, path in routes}
    # The started client, signed out for the walk: one that isn't started makes an
    # event loop for each request, which takes about twice as long.
    authorization = client.headers.pop("Authorization")
    checked = 0
    for method, path in routes:
        if path in OPEN_ROUTES:
            continue
        url = re.sub(r"\{[^}]+\}", "1", path)
        response = client.request(method, url, json={} if method in SENDS_A_BODY else None)
        assert (response.status_code, response.json()) == (401, SIGN_IN), f"{method} {path}"
        checked += 1
    assert checked >= 15  # the feature routes were all found
    client.headers["Authorization"] = authorization
    assert client.get("/api/organizations").json()["total"] == 0  # and nothing was written


def test_the_open_routes_answer_without_a_token(client):
    signed_out = TestClient(client.app)
    assert signed_out.get("/api/health").status_code == 200
    assert signed_out.get("/api/auth/config").status_code == 200
    response = signed_out.post("/api/auth/stand-in", json={"user_id": TEAMMATES[2].id})
    assert response.status_code == 200


def test_local_config_lists_the_teammates_and_nothing_of_supabase(client):
    assert client.get("/api/auth/config").json() == {
        "mode": "local",
        "teammates": [asdict(teammate) for teammate in TEAMMATES],
    }


def test_the_stand_in_signs_in_as_a_teammate(client):
    signed_out = TestClient(client.app)
    response = signed_out.post("/api/auth/stand-in", json={"user_id": TEAMMATES[1].id})
    assert set(response.json()) == {"access_token", "expires_at"}
    me = signed_out.get(
        "/api/me", headers={"Authorization": f"Bearer {response.json()['access_token']}"}
    )
    assert me.json() == asdict(TEAMMATES[1])


@pytest.mark.parametrize("user_id", ["00000000-0000-4000-8000-000000000999", ""])
def test_the_stand_in_refuses_an_unknown_teammate(client, user_id):
    response = TestClient(client.app).post("/api/auth/stand-in", json={"user_id": user_id})
    assert response.status_code == 422
    assert response.json()["detail"][0]["msg"] == "Choose one of the teammates"


def test_me_is_the_person_signed_in(client, client_as):
    assert client.get("/api/me").json() == asdict(TEAMMATES[0])
    assert client_as(TEAMMATES[2].id).get("/api/me").json() == asdict(TEAMMATES[2])


def test_who_is_taken_from_the_token_not_the_body(client):
    sent = {"id": TEAMMATES[1].id, "name": TEAMMATES[1].name}
    org = client.post(
        "/api/organizations",
        json={"name": "Northwind", "created_by": sent, "updated_by": TEAMMATES[1].id},
    ).json()
    alex = {"id": TEAMMATES[0].id, "name": TEAMMATES[0].name}
    assert org["created_by"] == alex and org["updated_by"] == alex


@pytest.fixture
def supabase_app(monkeypatch):
    """Made without starting it, so it never connects to the made-up database. A connection
    to anywhere but this computer fails; asyncio itself connects over loopback on Windows."""
    connect = socket.socket.connect

    def connect_to_loopback_only(sock: socket.socket, address) -> None:
        if not (isinstance(address, tuple) and address[0] in LOOPBACK):
            raise AssertionError(f"A test tried to reach {address}")
        connect(sock, address)

    monkeypatch.setattr(socket.socket, "connect", connect_to_loopback_only)
    return create_app(SUPABASE_SETTINGS)


def test_supabase_config_gives_the_url_and_key_and_no_teammates(supabase_app):
    assert TestClient(supabase_app).get("/api/auth/config").json() == {
        "mode": "supabase",
        "supabase_url": "https://example-ref.supabase.co",
        "supabase_publishable_key": "sb_publishable_made_up",
    }


def test_supabase_mode_has_no_stand_in(supabase_app):
    assert "/api/auth/stand-in" not in {path for _method, path in api_routes(supabase_app)}
    response = TestClient(supabase_app).post(
        "/api/auth/stand-in", json={"user_id": TEAMMATES[0].id}
    )
    assert response.status_code in (404, 405)


def test_supabase_mode_refuses_without_a_token(supabase_app):
    response = TestClient(supabase_app).get("/api/me")
    assert (response.status_code, response.json()) == (401, SIGN_IN)
