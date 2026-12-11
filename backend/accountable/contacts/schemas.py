from typing import Literal

from pydantic import BaseModel

from accountable.fields import Name, OptionalEmail, UtcTimeOut, optional_text

Status = Literal["lead", "qualified", "customer"]


class ContactIn(BaseModel):
    name: Name
    email: OptionalEmail = None
    phone: optional_text(50) = None
    job_title: optional_text(200) = None
    organization_id: int | None = None
    status: Status = "lead"


class ContactUpdate(BaseModel):
    """Only the fields that are sent change."""

    name: Name = None  # type: ignore[assignment]
    email: OptionalEmail = None
    phone: optional_text(50) = None
    job_title: optional_text(200) = None
    organization_id: int | None = None
    status: Status = None  # type: ignore[assignment]


class Contact(BaseModel):
    id: int
    name: str
    email: str | None
    phone: str | None
    job_title: str | None
    organization_id: int | None
    organization_name: str | None
    status: Status
    created_at: UtcTimeOut
    updated_at: UtcTimeOut


class ContactDetail(Contact):
    deal_count: int
    logged_activity_count: int


class ContactRef(BaseModel):
    id: int
    name: str
