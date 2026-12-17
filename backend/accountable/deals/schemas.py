from datetime import date
from typing import Annotated, Literal

from pydantic import MISSING, BaseModel

from accountable.auth.schemas import PersonRef, WithPeople
from accountable.contacts.schemas import ContactRef
from accountable.fields import Name, UtcTimeOut, whole_number

Stage = Literal["new", "qualified", "proposal", "negotiation", "won", "lost"]
Value = Annotated[int, whole_number(0, 1_000_000_000, "Enter a value from $0 to $1,000,000,000")]
Probability = Annotated[int, whole_number(0, 100, "Enter a probability from 0% to 100%")]


class DealIn(BaseModel):
    name: Name
    organization_id: int
    contact_id: int | None = None
    stage: Stage
    value: Value
    probability: Probability | None = None
    close_date: date | None = None


class DealUpdate(BaseModel):
    """Only the fields that are sent change."""

    # MISSING: a field that can't be empty may be left out, but not sent as null.
    name: Name | MISSING = MISSING
    organization_id: int | None = None
    contact_id: int | None = None
    stage: Stage | MISSING = MISSING
    value: Value | MISSING = MISSING
    probability: Probability | MISSING = MISSING
    close_date: date | None = None


class Move(BaseModel):
    stage: Stage
    before_deal_id: int | None = None


class Deal(WithPeople):
    id: int
    name: str
    organization_id: int | None
    organization_name: str | None
    contact_id: int | None
    contact_name: str | None
    stage: Stage
    value: int
    probability: int
    expected_revenue: int
    close_date: date | None
    is_late: bool
    position: int
    furthest_stage: str
    created_at: UtcTimeOut
    updated_at: UtcTimeOut
    created_by: PersonRef
    updated_by: PersonRef


class DealDetail(Deal):
    logged_activity_count: int


class DealChanged(DealDetail):
    """The deal after a change, and the contact who became a customer, if one did."""

    new_customer: ContactRef | None = None


class Card(BaseModel):
    id: int
    name: str
    organization_name: str | None
    stage: Stage
    value: int
    probability: int
    close_date: date | None
    is_late: bool


class Column(BaseModel):
    stage: Stage
    count: int
    value: int
    expected_revenue: int
    cards: list[Card]


class Totals(BaseModel):
    count: int
    value: int
    expected_revenue: int


class Pipeline(BaseModel):
    today: date
    columns: list[Column]
    open: Totals
