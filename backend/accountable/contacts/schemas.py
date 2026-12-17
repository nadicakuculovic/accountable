from typing import Annotated, Literal

from pydantic import MISSING, BaseModel

from accountable.auth.schemas import PersonRef, WithPeople
from accountable.fields import Name, OptionalEmail, UtcTimeOut, optional_text

Status = Literal["lead", "qualified", "customer"]
Phone = Annotated[str | None, optional_text(50)]
JobTitle = Annotated[str | None, optional_text(200)]


class ContactIn(BaseModel):
    name: Name
    email: OptionalEmail = None
    phone: Phone = None
    job_title: JobTitle = None
    organization_id: int | None = None
    status: Status = "lead"


class ContactUpdate(BaseModel):
    """Only the fields that are sent change."""

    # MISSING: a field that can't be empty may be left out, but not sent as null.
    name: Name | MISSING = MISSING
    email: OptionalEmail = None
    phone: Phone = None
    job_title: JobTitle = None
    organization_id: int | None = None
    status: Status | MISSING = MISSING


class Contact(WithPeople):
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
    created_by: PersonRef
    updated_by: PersonRef


class ContactDetail(Contact):
    deal_count: int
    logged_activity_count: int


class ContactRef(BaseModel):
    id: int
    name: str
