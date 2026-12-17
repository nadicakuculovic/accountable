"""The tables, on one MetaData. They link to each other, so they stay in one file.

The migrations in `migrations/versions/` make and change them, and must match them."""

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Column,
    Date,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    MetaData,
    String,
    Table,
    Text,
)

from accountable.stages import FUNNEL, STAGES


def _in(column: str, values: tuple[str, ...]) -> str:
    quoted = ", ".join(f"'{value}'" for value in values)
    return f"{column} IN ({quoted})"


metadata = MetaData()

PERSON_ID = String(36)  # a Supabase user id, a UUID, as text

users = Table(
    "users",
    metadata,
    Column("id", PERSON_ID, primary_key=True),
    Column("name", String(320), nullable=False),
    Column("email", String(320)),
    Column("created_at", DateTime, nullable=False),
    Column("updated_at", DateTime, nullable=False),
)


def _changed_by() -> tuple[Column, Column]:
    """Who added a record and who last changed it."""
    return (
        Column("created_by", PERSON_ID, ForeignKey("users.id"), nullable=False),
        Column("updated_by", PERSON_ID, ForeignKey("users.id"), nullable=False),
    )


organizations = Table(
    "organizations",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String(200), nullable=False),
    Column("website", String(500)),
    Column("industry", String(100)),
    Column("notes", Text),
    Column("created_at", DateTime, nullable=False),
    Column("updated_at", DateTime, nullable=False),
    *_changed_by(),
)

contacts = Table(
    "contacts",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String(200), nullable=False),
    Column("email", String(320)),
    Column("phone", String(50)),
    Column("job_title", String(200)),
    Column("organization_id", Integer, ForeignKey("organizations.id", ondelete="SET NULL")),
    Column("status", String(20), nullable=False, server_default="lead"),
    Column("created_at", DateTime, nullable=False),
    Column("updated_at", DateTime, nullable=False),
    *_changed_by(),
    CheckConstraint(_in("status", ("lead", "qualified", "customer")), name="contacts_status"),
    Index("ix_contacts_organization", "organization_id"),
    Index("ix_contacts_status", "status"),
)

deals = Table(
    "deals",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String(200), nullable=False),
    Column("organization_id", Integer, ForeignKey("organizations.id", ondelete="SET NULL")),
    Column("contact_id", Integer, ForeignKey("contacts.id", ondelete="SET NULL")),
    Column("stage", String(20), nullable=False),
    Column("value", Integer, nullable=False),
    Column("probability", Integer, nullable=False),
    Column("close_date", Date),
    Column("position", Integer, nullable=False, server_default="0"),
    Column("furthest_stage", String(20), nullable=False),
    Column("created_at", DateTime, nullable=False),
    Column("updated_at", DateTime, nullable=False),
    *_changed_by(),
    CheckConstraint(_in("stage", STAGES), name="deals_stage"),
    CheckConstraint(_in("furthest_stage", FUNNEL), name="deals_furthest_stage"),
    CheckConstraint("value >= 0 AND value <= 1000000000", name="deals_value"),
    CheckConstraint("probability >= 0 AND probability <= 100", name="deals_probability"),
    Index("ix_deals_organization", "organization_id"),
    Index("ix_deals_contact", "contact_id"),
    Index("ix_deals_stage_position", "stage", "position"),
    Index("ix_deals_close_date", "close_date"),
)

activities = Table(
    "activities",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("type", String(20), nullable=False),
    Column("description", Text, nullable=False),
    Column("occurred_at", DateTime, nullable=False),
    Column("logged_on", String(10), nullable=False),
    Column("contact_id", Integer, ForeignKey("contacts.id", ondelete="SET NULL")),
    Column("deal_id", Integer, ForeignKey("deals.id", ondelete="SET NULL")),
    Column("follow_up_date", Date),
    Column("done", Boolean, nullable=False, server_default="0"),
    Column("from_stage", String(20)),
    Column("to_stage", String(20)),
    Column("created_at", DateTime, nullable=False),
    Column("updated_at", DateTime, nullable=False),
    *_changed_by(),
    CheckConstraint(_in("type", ("note", "call", "email", "stage_change")), name="activities_type"),
    CheckConstraint(_in("logged_on", ("contact", "deal")), name="activities_logged_on"),
    CheckConstraint(
        "(logged_on = 'contact' AND contact_id IS NOT NULL) OR (logged_on = 'deal' AND deal_id IS NOT NULL)",
        name="activities_logged_on_filled",
    ),
    Index("ix_activities_contact_time", "contact_id", "occurred_at"),
    Index("ix_activities_deal_time", "deal_id", "occurred_at"),
    Index("ix_activities_follow_up", "follow_up_date", "done"),
    Index("ix_activities_time", "occurred_at"),
)
