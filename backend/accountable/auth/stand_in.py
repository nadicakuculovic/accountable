"""The stand-in sign-in, for local mode: made-up teammates, and tokens shaped like Supabase's,
so the same token check reads them and nobody's real password is needed."""

import time
from dataclasses import dataclass
from functools import cache

import jwt
from cryptography.hazmat.primitives.asymmetric import ec

# What Supabase's tokens carry, so the stand-in's look the same to the check.
ALGORITHM = "ES256"
AUDIENCE = "authenticated"
ROLE = "authenticated"
KEY_ID = "stand-in"
TOKEN_LIFETIME_SECONDS = 12 * 60 * 60


@dataclass(frozen=True)
class Teammate:
    id: str
    name: str
    email: str


TEAMMATES = (
    Teammate("00000000-0000-4000-8000-0000000000a1", "Alex Rivera", "alex.rivera@accountable.test"),
    Teammate("00000000-0000-4000-8000-0000000000a2", "Jordan Lee", "jordan.lee@accountable.test"),
    Teammate(
        "00000000-0000-4000-8000-0000000000a3",
        "Priya Natarajan",
        "priya.natarajan@accountable.test",
    ),
)


@cache
def _signing_key() -> ec.EllipticCurvePrivateKey:
    """Made once per process and never saved, so restarting the backend signs everyone out."""
    return ec.generate_private_key(ec.SECP256R1())


def public_key() -> ec.EllipticCurvePublicKey:
    return _signing_key().public_key()


def find(teammate_id: str) -> Teammate | None:
    return next((teammate for teammate in TEAMMATES if teammate.id == teammate_id), None)


def issue_token(teammate: Teammate) -> tuple[str, int]:
    """A token for the teammate and when it runs out, in seconds since 1970.

    It uses the real time, not clock.now(): the check compares the expiry with the real time,
    and the tests set clock.now() to a fixed day."""
    issued_at = int(time.time())
    expires_at = issued_at + TOKEN_LIFETIME_SECONDS
    claims = {
        "sub": teammate.id,
        "email": teammate.email,
        "aud": AUDIENCE,
        "role": ROLE,
        "iat": issued_at,
        "exp": expires_at,
        "user_metadata": {"display_name": teammate.name},
    }
    token = jwt.encode(claims, _signing_key(), algorithm=ALGORITHM, headers={"kid": KEY_ID})
    return token, expires_at
