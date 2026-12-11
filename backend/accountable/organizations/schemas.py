from pydantic import BaseModel

from accountable.fields import Name, UtcTimeOut, optional_text


class OrganizationIn(BaseModel):
    name: Name
    website: optional_text(500) = None
    industry: optional_text(100) = None
    notes: optional_text(5000) = None


class OrganizationUpdate(BaseModel):
    """Only the fields that are sent change."""

    name: Name = None  # type: ignore[assignment]
    website: optional_text(500) = None
    industry: optional_text(100) = None
    notes: optional_text(5000) = None


class Organization(BaseModel):
    id: int
    name: str
    website: str | None
    industry: str | None
    notes: str | None
    contact_count: int
    deal_count: int
    created_at: UtcTimeOut
    updated_at: UtcTimeOut
