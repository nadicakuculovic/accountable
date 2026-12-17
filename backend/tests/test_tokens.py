"""The token check (users.md, "Backend"). Every key and token is made here at run time, and
Supabase's keys are served by a stub in place of the network."""

import io
import json
import secrets
import time
import urllib.request
from dataclasses import asdict
from urllib.error import URLError

import jwt
import jwt.jwks_client
import pytest
from accountable.auth import stand_in
from accountable.auth.tokens import PERSON, Person, checker_for
from accountable.settings import LOCAL, SUPABASE, Settings
from cryptography.hazmat.primitives.asymmetric import ec
from fastapi import FastAPI
from fastapi.testclient import TestClient
from jwt.algorithms import ECAlgorithm

SUPABASE_URL = "https://example-ref.supabase.co"
JWKS_URL = f"{SUPABASE_URL}/auth/v1/.well-known/jwks.json"
SIGN_IN = {"detail": "Sign in to continue."}
UNREACHABLE = {"detail": "Can't reach the sign-in service. Try again."}
PERSON_ID = "6f1c2b9e-1111-4222-8333-444455556666"


def new_key(curve: ec.EllipticCurve | None = None) -> ec.EllipticCurvePrivateKey:
    return ec.generate_private_key(curve or ec.SECP256R1())


def claims(**changes) -> dict:
    now = int(time.time())
    base = {
        "sub": PERSON_ID,
        "email": "sam.ortiz@accountable.test",
        "aud": "authenticated",
        "role": "authenticated",
        "iat": now,
        "exp": now + 3600,
        "user_metadata": {"display_name": "Sam Ortiz"},
    }
    return {key: value for key, value in {**base, **changes}.items() if value is not None}


def token(key, kid: str | None, algorithm: str = "ES256", **changes) -> str:
    headers = {"kid": kid} if kid is not None else None
    return jwt.encode(claims(**changes), key, algorithm=algorithm, headers=headers)


def jwk(kid: str, key: ec.EllipticCurvePrivateKey, algorithm: str = "ES256") -> dict:
    return {
        **ECAlgorithm.to_jwk(key.public_key(), as_dict=True),
        "kid": kid,
        "alg": algorithm,
        "use": "sig",
    }


class FakeSupabase:
    """Answers PyJWKClient's fetch of Supabase's keys without the network, counts the fetches,
    and moves PyJWKClient's clock on by hand."""

    def __init__(self, monkeypatch: pytest.MonkeyPatch):
        self.keys: list[dict] = []
        self.fetches = 0
        self.reachable = True
        self.seconds = 1000.0
        monkeypatch.setattr(urllib.request, "build_opener", lambda *_handlers: self)
        monkeypatch.setattr(jwt.jwks_client, "time", self)

    def open(self, request: urllib.request.Request, timeout: float):
        assert request.full_url == JWKS_URL
        self.fetches += 1
        if not self.reachable:
            raise URLError("no route to host")
        return io.BytesIO(json.dumps({"keys": self.keys}).encode())

    def monotonic(self) -> float:
        return self.seconds


@pytest.fixture
def supabase(monkeypatch) -> FakeSupabase:
    return FakeSupabase(monkeypatch)


def asker(settings: Settings) -> TestClient:
    """A small app with one route behind the check, made the way main.py makes the checker."""
    app = FastAPI()
    app.state.token_checker = checker_for(settings)

    @app.get("/api/who")
    def who(person: Person = PERSON) -> dict:
        return asdict(person)

    return TestClient(app)


def ask(client: TestClient, bearer: str | None = None, authorization: str | None = None):
    if bearer is not None:
        authorization = f"Bearer {bearer}"
    headers = {"Authorization": authorization} if authorization is not None else {}
    return client.get("/api/who", headers=headers)


@pytest.fixture
def supabase_client(supabase) -> TestClient:
    return asker(
        Settings(
            mode=SUPABASE,
            database_url="postgresql://made-up",
            supabase_url=SUPABASE_URL,
            supabase_publishable_key="sb_publishable_made_up",
        )
    )


@pytest.fixture
def local_client() -> TestClient:
    return asker(Settings(mode=LOCAL))


# Supabase mode


def test_a_good_token_gives_the_person(supabase, supabase_client):
    key = new_key()
    supabase.keys = [jwk("key-1", key)]
    response = ask(supabase_client, token(key, "key-1"))
    assert response.status_code == 200, response.text
    assert response.json() == {
        "id": PERSON_ID,
        "name": "Sam Ortiz",
        "email": "sam.ortiz@accountable.test",
    }


@pytest.mark.parametrize(
    "metadata", [None, {}, {"display_name": "  "}, {"display_name": None}, "not a dict"]
)
def test_the_name_falls_back_to_the_email(supabase, supabase_client, metadata):
    key = new_key()
    supabase.keys = [jwk("key-1", key)]
    response = ask(supabase_client, token(key, "key-1", user_metadata=metadata))
    assert response.json()["name"] == "sam.ortiz@accountable.test"


def test_within_the_leeway_an_expired_token_still_passes(supabase, supabase_client):
    key = new_key()
    supabase.keys = [jwk("key-1", key)]
    just_expired = int(time.time()) - 10
    assert ask(supabase_client, token(key, "key-1", exp=just_expired)).status_code == 200


def rejected_tokens(key, other_key) -> dict[str, str | None]:
    now = int(time.time())
    return {
        "expired past the leeway": token(key, "key-1", exp=now - 31),
        "signed with another key": token(other_key, "key-1"),
        "wrong audience": token(key, "key-1", aud="anon"),
        "unknown key id": token(other_key, "key-2"),
        "no key id": token(key, None),
        "no expiry": token(key, "key-1", exp=None),
        "no subject": token(key, "key-1", sub=None),
        "no email, as an anonymous user's": token(key, "key-1", email=None),
        "malformed": "not-a-token",
        "HS256": token(secrets.token_bytes(32), "key-1", algorithm="HS256"),
        "no algorithm": token(None, "key-1", algorithm="none"),
    }


def test_bad_tokens_get_401(supabase, supabase_client):
    key, other_key = new_key(), new_key()
    supabase.keys = [jwk("key-1", key)]
    for reason, bad in rejected_tokens(key, other_key).items():
        response = ask(supabase_client, bad)
        assert (response.status_code, response.json()) == (401, SIGN_IN), reason


@pytest.mark.parametrize("authorization", [None, "", "Basic c2FtOnB3", "Bearer", "Bearer   "])
def test_no_bearer_token_gets_401(supabase_client, authorization):
    response = ask(supabase_client, authorization=authorization)
    assert (response.status_code, response.json()) == (401, SIGN_IN)
    assert response.headers["WWW-Authenticate"] == "Bearer"


def test_a_key_is_used_only_with_es256(supabase, supabase_client):
    key = new_key(ec.SECP384R1())
    supabase.keys = [jwk("key-384", key, algorithm="ES384")]
    assert ask(supabase_client, token(key, "key-384", algorithm="ES384")).status_code == 401


def test_keys_are_fetched_once_and_kept(supabase, supabase_client):
    key = new_key()
    supabase.keys = [jwk("key-1", key)]
    for _ in range(3):
        assert ask(supabase_client, token(key, "key-1")).status_code == 200
    assert supabase.fetches == 1
    supabase.reachable = False
    supabase.seconds += 3600
    assert ask(supabase_client, token(key, "key-1")).status_code == 200
    assert supabase.fetches == 1


def test_an_unknown_key_id_fetches_again_at_most_once_a_minute(supabase, supabase_client):
    key, rotated_in = new_key(), new_key()
    supabase.keys = [jwk("key-1", key)]
    assert ask(supabase_client, token(key, "key-1")).status_code == 200
    supabase.keys = [jwk("key-1", key), jwk("key-2", rotated_in)]

    supabase.seconds += 30
    assert ask(supabase_client, token(rotated_in, "key-2")).status_code == 401
    assert supabase.fetches == 1

    supabase.seconds += 31
    assert ask(supabase_client, token(rotated_in, "key-2")).status_code == 200
    assert supabase.fetches == 2
    assert ask(supabase_client, token(new_key(), "key-3")).status_code == 401
    assert supabase.fetches == 2


def test_keys_out_of_reach_give_503(supabase, supabase_client):
    supabase.reachable = False
    response = ask(supabase_client, token(new_key(), "key-1"))
    assert (response.status_code, response.json()) == (503, UNREACHABLE)


def test_keys_that_arent_json_give_503(supabase, supabase_client, monkeypatch):
    monkeypatch.setattr(supabase, "open", lambda *_args, **_kwargs: io.BytesIO(b"<html>"))
    response = ask(supabase_client, token(new_key(), "key-1"))
    assert (response.status_code, response.json()) == (503, UNREACHABLE)


# Local mode: the stand-in's tokens


def test_local_mode_reads_the_stand_ins_tokens(local_client):
    alex = stand_in.TEAMMATES[0]
    access_token, expires_at = stand_in.issue_token(alex)
    response = ask(local_client, access_token)
    assert response.status_code == 200, response.text
    assert response.json() == asdict(alex)
    assert expires_at - time.time() == pytest.approx(12 * 3600, abs=5)


def test_local_mode_refuses_any_other_key(local_client):
    other_key = new_key()
    for kid in (stand_in.KEY_ID, "key-1", None):
        response = ask(local_client, token(other_key, kid))
        assert (response.status_code, response.json()) == (401, SIGN_IN), kid


def test_local_mode_never_fetches(supabase, local_client):
    access_token, _ = stand_in.issue_token(stand_in.TEAMMATES[1])
    assert ask(local_client, access_token).status_code == 200
    assert supabase.fetches == 0
