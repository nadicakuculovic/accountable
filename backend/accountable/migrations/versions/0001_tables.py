"""The four tables as they were before sign-in.

A local file from before migrations already has them, and is marked as being at this
revision without running it (`migrate.py`).

Revision ID: 0001
Revises:
Create Date: 2026-12-16
"""

from collections.abc import Sequence

import sqlalchemy as sa
from accountable.migrate import enable_row_level_security
from alembic import op

revision: str = "0001"
down_revision: str | Sequence[str] | None = None
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

TABLES = ("organizations", "contacts", "deals", "activities")


def upgrade() -> None:
    op.create_table(
        "organizations",
        sa.Column("id", sa.Integer, primary_key=True),
        sa.Column("name", sa.String(200), nullable=False),
        sa.Column("website", sa.String(500)),
        sa.Column("industry", sa.String(100)),
        sa.Column("notes", sa.Text),
        sa.Column("created_at", sa.DateTime, nullable=False),
        sa.Column("updated_at", sa.DateTime, nullable=False),
    )
    op.create_table(
        "contacts",
        sa.Column("id", sa.Integer, primary_key=True),
        sa.Column("name", sa.String(200), nullable=False),
        sa.Column("email", sa.String(320)),
        sa.Column("phone", sa.String(50)),
        sa.Column("job_title", sa.String(200)),
        sa.Column(
            "organization_id",
            sa.Integer,
            sa.ForeignKey("organizations.id", ondelete="SET NULL"),
        ),
        sa.Column("status", sa.String(20), nullable=False, server_default="lead"),
        sa.Column("created_at", sa.DateTime, nullable=False),
        sa.Column("updated_at", sa.DateTime, nullable=False),
        sa.CheckConstraint("status IN ('lead', 'qualified', 'customer')", name="contacts_status"),
    )
    op.create_index("ix_contacts_organization", "contacts", ["organization_id"])
    op.create_index("ix_contacts_status", "contacts", ["status"])
    op.create_table(
        "deals",
        sa.Column("id", sa.Integer, primary_key=True),
        sa.Column("name", sa.String(200), nullable=False),
        sa.Column(
            "organization_id",
            sa.Integer,
            sa.ForeignKey("organizations.id", ondelete="SET NULL"),
        ),
        sa.Column("contact_id", sa.Integer, sa.ForeignKey("contacts.id", ondelete="SET NULL")),
        sa.Column("stage", sa.String(20), nullable=False),
        sa.Column("value", sa.Integer, nullable=False),
        sa.Column("probability", sa.Integer, nullable=False),
        sa.Column("close_date", sa.Date),
        sa.Column("position", sa.Integer, nullable=False, server_default="0"),
        sa.Column("furthest_stage", sa.String(20), nullable=False),
        sa.Column("created_at", sa.DateTime, nullable=False),
        sa.Column("updated_at", sa.DateTime, nullable=False),
        sa.CheckConstraint(
            "stage IN ('new', 'qualified', 'proposal', 'negotiation', 'won', 'lost')",
            name="deals_stage",
        ),
        sa.CheckConstraint(
            "furthest_stage IN ('new', 'qualified', 'proposal', 'negotiation', 'won')",
            name="deals_furthest_stage",
        ),
        sa.CheckConstraint("value >= 0 AND value <= 1000000000", name="deals_value"),
        sa.CheckConstraint("probability >= 0 AND probability <= 100", name="deals_probability"),
    )
    op.create_index("ix_deals_organization", "deals", ["organization_id"])
    op.create_index("ix_deals_contact", "deals", ["contact_id"])
    op.create_index("ix_deals_stage_position", "deals", ["stage", "position"])
    op.create_index("ix_deals_close_date", "deals", ["close_date"])
    op.create_table(
        "activities",
        sa.Column("id", sa.Integer, primary_key=True),
        sa.Column("type", sa.String(20), nullable=False),
        sa.Column("description", sa.Text, nullable=False),
        sa.Column("occurred_at", sa.DateTime, nullable=False),
        sa.Column("logged_on", sa.String(10), nullable=False),
        sa.Column("contact_id", sa.Integer, sa.ForeignKey("contacts.id", ondelete="SET NULL")),
        sa.Column("deal_id", sa.Integer, sa.ForeignKey("deals.id", ondelete="SET NULL")),
        sa.Column("follow_up_date", sa.Date),
        sa.Column("done", sa.Boolean, nullable=False, server_default="0"),
        sa.Column("from_stage", sa.String(20)),
        sa.Column("to_stage", sa.String(20)),
        sa.Column("created_at", sa.DateTime, nullable=False),
        sa.Column("updated_at", sa.DateTime, nullable=False),
        sa.CheckConstraint(
            "type IN ('note', 'call', 'email', 'stage_change')", name="activities_type"
        ),
        sa.CheckConstraint("logged_on IN ('contact', 'deal')", name="activities_logged_on"),
        sa.CheckConstraint(
            "(logged_on = 'contact' AND contact_id IS NOT NULL) "
            "OR (logged_on = 'deal' AND deal_id IS NOT NULL)",
            name="activities_logged_on_filled",
        ),
    )
    op.create_index("ix_activities_contact_time", "activities", ["contact_id", "occurred_at"])
    op.create_index("ix_activities_deal_time", "activities", ["deal_id", "occurred_at"])
    op.create_index("ix_activities_follow_up", "activities", ["follow_up_date", "done"])
    op.create_index("ix_activities_time", "activities", ["occurred_at"])
    # Alembic has made its own table by now, and the Data API would serve it too.
    enable_row_level_security(*TABLES, op.get_context().version_table)


def downgrade() -> None:
    for name in reversed(TABLES):
        op.drop_table(name)
