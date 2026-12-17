from typing import Annotated

from pydantic import MISSING, BaseModel

from accountable.auth.schemas import PersonRef, WithPeople
from accountable.fields import Name, UtcTimeOut, optional_text

Website = Annotated[str | None, optional_text(500)]
Industry = Annotated[str | None, optional_text(100)]
Notes = Annotated[str | None, optional_text(5000)]


class OrganizationIn(BaseModel):
    name: Name
    website: Website = None
    industry: Industry = None
    notes: Notes = None


class OrganizationUpdate(BaseModel):
    """Only the fields that are sent change."""

    # MISSING: the name can't be empty, so it may be left out, but not sent as null.
    name: Name | MISSING = MISSING
    website: Website = None
    industry: Industry = None
    notes: Notes = None


class Organization(WithPeople):
    id: int
    name: str
    website: str | None
    industry: str | None
    notes: str | None
    contact_count: int
    deal_count: int
    created_at: UtcTimeOut
    updated_at: UtcTimeOut
    created_by: PersonRef
    updated_by: PersonRef
