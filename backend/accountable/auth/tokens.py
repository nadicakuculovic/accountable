"""The token check: who is asking, from the token in the Authorization header.

In Supabase mode the token is Supabase Auth's, checked with the project's public keys. In local
mode it's the stand-in's, checked with the stand-in's public key. Either way the person comes
from the token alone, never from the request's body, address or other headers."""

import json
import math
from dataclasses import dataclass
from typing import Any, Protocol

import jwt
from cryptography.hazmat.primitives.asymmetric.ec import EllipticCurvePublicKey
from fastapi import Depends, HTTPException, Request
from jwt import PyJWKClient, PyJWKClientConnectionError, PyJWKClientError, PyJWKSetError

from accountable.auth import stand_in
from accountable.settings import Settings

ALGORITHM = "ES256"  # the only one accepted, so a token can't pick a weaker one
AUDIENCE = "authenticated"
LEEWAY_SECONDS = 30  # for clocks a few seconds apart
REQUIRED_CLAIMS = ["exp", "sub", "aud"]

JWKS_PATH = "/auth/v1/.well-known/jwks.json"
# Supabase's keys are kept once fetched. A token naming a key we don't have fetches them again,
# at most once a minute, so a key Supabase rotates in is picked up.
KEEP_KEYS_SECONDS = math.inf
REFETCH_SECONDS = 60
FETCH_TIMEOUT_SECONDS = 5

SIGN_IN_TO_CONTINUE = "Sign in to continue."
SIGN_IN_SERVICE_UNREACHABLE = "Can't reach the sign-in service. Try again."
BEARER = "bearer"


@dataclass(frozen=True)
class Person:
    id: str
    name: str
    email: str


class TokenRejected(Exception):
    """401: no token, or one that isn't valid."""


class KeysUnreachable(Exception):
    """503: Supabase's keys can't be fetched, so the token can't be checked either way."""


class Keys(Protocol):
    def key_for(self, key_id: str | None) -> Any:
        """The public key for the token's key id. Raises TokenRejected or KeysUnreachable."""
        ...


class StandInKey:
    def key_for(self, key_id: str | None) -> EllipticCurvePublicKey:
        if key_id != stand_in.KEY_ID:
            raise TokenRejected
        return stand_in.public_key()


class SupabaseKeys:
    def __init__(self, supabase_url: str):
        self._client = PyJWKClient(
            supabase_url.rstrip("/") + JWKS_PATH,
            lifespan=KEEP_KEYS_SECONDS,
            cooldown_duration=REFETCH_SECONDS,
            timeout=FETCH_TIMEOUT_SECONDS,
        )

    def key_for(self, key_id: str | None) -> Any:
        if not key_id:
            raise TokenRejected
        try:
            signing_key = self._client.get_signing_key(key_id)
        except (PyJWKClientConnectionError, json.JSONDecodeError) as error:
            raise KeysUnreachable from error
        except (PyJWKClientError, PyJWKSetError) as error:
            raise TokenRejected from error
        # Each key is used only with its own algorithm.
        if signing_key.algorithm_name != ALGORITHM:
            raise TokenRejected
        return signing_key.key


class TokenChecker:
    def __init__(self, keys: Keys):
        self._keys = keys

    def person(self, token: str) -> Person:
        try:
            key = self._keys.key_for(jwt.get_unverified_header(token).get("kid"))
            claims = jwt.decode(
                token,
                key,
                algorithms=[ALGORITHM],
                audience=AUDIENCE,
                leeway=LEEWAY_SECONDS,
                options={"require": REQUIRED_CLAIMS},
            )
        except jwt.InvalidTokenError as error:
            raise TokenRejected from error
        return _person_from(claims)


def _person_from(claims: dict) -> Person:
    """The name is the display name in the user's metadata, or else their email address.
    A token without an email, such as an anonymous Supabase user's, names nobody on the team."""
    email = _text(claims.get("email"))
    if not email:
        raise TokenRejected
    metadata = claims.get("user_metadata")
    name = _text(metadata.get("display_name")) if isinstance(metadata, dict) else ""
    return Person(id=claims["sub"], name=name or email, email=email)


def _text(value: Any) -> str:
    return value.strip() if isinstance(value, str) else ""


def checker_for(settings: Settings) -> TokenChecker:
    """Made once at start. Nothing is fetched until the first token arrives."""
    if settings.is_local:
        return TokenChecker(StandInKey())
    return TokenChecker(SupabaseKeys(settings.supabase_url))


def _bearer_token(request: Request) -> str:
    scheme, _, token = request.headers.get("Authorization", "").partition(" ")
    if scheme.lower() != BEARER or not token.strip():
        raise TokenRejected
    return token.strip()


def current_person(request: Request) -> Person:
    checker: TokenChecker = request.app.state.token_checker
    try:
        return checker.person(_bearer_token(request))
    except TokenRejected:
        raise HTTPException(
            status_code=401, detail=SIGN_IN_TO_CONTINUE, headers={"WWW-Authenticate": "Bearer"}
        ) from None
    except KeysUnreachable:
        raise HTTPException(status_code=503, detail=SIGN_IN_SERVICE_UNREACHABLE) from None


# The person signed in, or 401. main.py puts it on every feature router.
PERSON = Depends(current_person)
