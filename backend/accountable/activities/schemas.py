from datetime import date
from typing import Literal

from pydantic import BaseModel

from accountable.fields import UtcTimeIn, UtcTimeOut, required_text

Description = required_text(5000, "Enter a description")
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

    type: LoggedType = None  # type: ignore[assignment]
    description: Description = None  # type: ignore[assignment]
    occurred_at: UtcTimeIn = None  # type: ignore[assignment]
    follow_up_date: date | None = None
    done: bool = None  # type: ignore[assignment]
    deal_id: int | None = None


class Activity(BaseModel):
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
