"""The mode and the Supabase settings, read once at start (deployment.md, "Two modes").

Nothing else reads the environment for them.
"""

import os
from dataclasses import dataclass
from typing import Literal

Mode = Literal["local", "supabase"]
LOCAL: Mode = "local"
SUPABASE: Mode = "supabase"

MODE_VARIABLE = "ACCOUNTABLE_MODE"
# Render sets this on every service, so local mode's stand-in sign-in can never run there.
RENDER_VARIABLE = "RENDER"
DATABASE_URL = "DATABASE_URL"
SUPABASE_URL = "SUPABASE_URL"
SUPABASE_PUBLISHABLE_KEY = "SUPABASE_PUBLISHABLE_KEY"
SUPABASE_SETTINGS = (DATABASE_URL, SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY)


class SettingsError(Exception):
    """A setting is missing or wrong. The message says which, in plain words."""


@dataclass(frozen=True)
class Settings:
    mode: Mode
    # In local mode these stay empty, even when they're set, so nothing can reach Supabase.
    database_url: str = ""
    supabase_url: str = ""
    supabase_publishable_key: str = ""

    @property
    def is_local(self) -> bool:
        return self.mode == LOCAL


def load_settings() -> Settings:
    mode = os.environ.get(MODE_VARIABLE, "").strip() or SUPABASE
    if mode == LOCAL:
        return _local()
    if mode == SUPABASE:
        return _supabase()
    raise SettingsError(f"{MODE_VARIABLE} is '{mode}'. Leave it out, or set it to {LOCAL}.")


def _local() -> Settings:
    if os.environ.get(RENDER_VARIABLE):
        raise SettingsError(
            f"Local mode can't run on Render: its sign-in needs no password. "
            f"Leave {MODE_VARIABLE} out to run in Supabase mode."
        )
    return Settings(mode=LOCAL)


def _supabase() -> Settings:
    values = {name: os.environ.get(name, "").strip() for name in SUPABASE_SETTINGS}
    missing = [name for name, value in values.items() if not value]
    if missing:
        raise SettingsError(
            f"Supabase mode needs {_and(SUPABASE_SETTINGS)}. Missing: {_and(missing)}. "
            f"Put them in .env, or set {MODE_VARIABLE}={LOCAL} for the local copy."
        )
    return Settings(
        mode=SUPABASE,
        database_url=values[DATABASE_URL],
        supabase_url=values[SUPABASE_URL].rstrip("/"),
        supabase_publishable_key=values[SUPABASE_PUBLISHABLE_KEY],
    )


def _and(names: list[str] | tuple[str, ...]) -> str:
    if len(names) == 1:
        return names[0]
    return f"{', '.join(names[:-1])} and {names[-1]}"
