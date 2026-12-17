from collections.abc import Mapping
from typing import Annotated, Any, Literal

from pydantic import BaseModel, Field, model_validator


class PersonRef(BaseModel):
    """Who added or last changed a record."""

    id: str
    name: str


class Profile(PersonRef):
    """The person signed in, or one of the stand-in's teammates."""

    email: str


class WithPeople(BaseModel):
    """For a record that shows who added and last changed it, as created_by and updated_by.

    The services select each person's id and name as flat columns, created_by and
    created_by_name, and the same for updated_by. This puts each pair together as {id, name}."""

    @model_validator(mode="before")
    @classmethod
    def _people_as_refs(cls, data: Any) -> Any:
        if not isinstance(data, Mapping) or "created_by_name" not in data:
            return data
        record = {
            key: value
            for key, value in data.items()
            if key not in ("created_by_name", "updated_by_name")
        }
        record["created_by"] = {"id": data["created_by"], "name": data["created_by_name"]}
        record["updated_by"] = {"id": data["updated_by"], "name": data["updated_by_name"]}
        return record


class LocalConfig(BaseModel):
    mode: Literal["local"] = "local"
    teammates: list[Profile]


class SupabaseConfig(BaseModel):
    mode: Literal["supabase"] = "supabase"
    supabase_url: str
    supabase_publishable_key: str


AuthConfig = Annotated[LocalConfig | SupabaseConfig, Field(discriminator="mode")]


class StandInRequest(BaseModel):
    user_id: str


class Token(BaseModel):
    access_token: str
    expires_at: int  # seconds since 1970, as Supabase's sessions give it
