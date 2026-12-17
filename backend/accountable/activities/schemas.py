from datetime import date
from typing import Annotated, Literal

from pydantic import MISSING, BaseModel

from accountable.auth.schemas import PersonRef, WithPeople
from accountable.fields import UtcTimeIn, UtcTimeOut, required_text

Description = Annotated[str, required_text(5000, "Enter a description")]
LoggedType = Literal["note", "call", "email"]


class ActivityIn(BaseModel):
    logged_on: Literal["contact", "deal"]
    contact_id: int | None = None
    deal_id: int | None = None
    type: LoggedType
    description: Description
    occurred_at: UtcTimeIn | None = None
    follow_up_date: date | None = None


class ActivityUpdate(BaseModel):
    """Only the fields that are sent change. The record it was logged on can't change."""

    # MISSING: a field that can't be empty may be left out, but not sent as null.
    type: LoggedType | MISSING = MISSING
    description: Description | MISSING = MISSING
    occurred_at: UtcTimeIn | MISSING = MISSING
    follow_up_date: date | None = None
    done: bool | MISSING = MISSING
    deal_id: int | None = None


class Activity(WithPeople):
    id: int
    type: Literal["note", "call", "email", "stage_change"]
    description: str
    occurred_at: UtcTimeOut
    logged_on: Literal["contact", "deal"]
    contact_id: int | None
    contact_name: str | None
    deal_id: int | None
    deal_name: str | None
    follow_up_date: date | None
    done: bool
    from_stage: str | None
    to_stage: str | None
    created_at: UtcTimeOut
    updated_at: UtcTimeOut
    created_by: PersonRef
    updated_by: PersonRef
