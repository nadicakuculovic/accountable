from dataclasses import asdict

from fastapi import APIRouter, Request

from accountable.auth import stand_in
from accountable.auth.schemas import (
    AuthConfig,
    LocalConfig,
    Profile,
    StandInRequest,
    SupabaseConfig,
    Token,
)
from accountable.auth.tokens import PERSON, Person
from accountable.errors import Invalid
from accountable.settings import Settings

# main.py includes this router without the token check: the sign-in screen needs the config
# before anyone has signed in, and /api/me asks for the person itself.
router = APIRouter(prefix="/api", tags=["auth"])


@router.get("/auth/config", response_model=AuthConfig)
def get_config(request: Request):
    settings: Settings = request.app.state.settings
    if settings.is_local:
        return LocalConfig(
            teammates=[Profile(**asdict(teammate)) for teammate in stand_in.TEAMMATES]
        )
    return SupabaseConfig(
        supabase_url=settings.supabase_url,
        supabase_publishable_key=settings.supabase_publishable_key,
    )


@router.get("/me", response_model=Profile)
def get_me(person: Person = PERSON):
    return Profile(**asdict(person))


# Included only in local mode, so in Supabase mode the route doesn't exist.
stand_in_router = APIRouter(prefix="/api/auth", tags=["auth"])


@stand_in_router.post("/stand-in", response_model=Token)
def sign_in_as(body: StandInRequest):
    teammate = stand_in.find(body.user_id)
    if teammate is None:
        raise Invalid("user_id", "Choose one of the teammates")
    access_token, expires_at = stand_in.issue_token(teammate)
    return Token(access_token=access_token, expires_at=expires_at)
