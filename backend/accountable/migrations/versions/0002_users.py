"""People, and who added and last changed each record.

Adds `users` with the "Sample data migration" person, then `created_by` and `updated_by`
on the four record tables. Records already there are credited to that person.

Revision ID: 0002
Revises: 0001
Create Date: 2026-12-16
"""

from collections.abc import Sequence
from datetime import UTC, datetime

import sqlalchemy as sa
from accountable.migrate import enable_row_level_security
from alembic import op

revision: str = "0002"
down_revision: str | Sequence[str] | None = "0001"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

# Fixed here as they were when this ran. seed.py holds the same values for the app.
SAMPLE_DATA_PERSON_ID = "00000000-0000-0000-0000-000000000000"
SAMPLE_DATA_PERSON_NAME = "Sample data migration"
PERSON_ID = sa.String(36)
RECORD_TABLES = ("organizations", "contacts", "deals", "activities")
CHANGED_BY = ("created_by", "updated_by")


def upgrade() -> None:
    users = op.create_table(
        "users",
        sa.Column("id", PERSON_ID, primary_key=True),
        sa.Column("name", sa.String(320), nullable=False),
        sa.Column("email", sa.String(320)),
        sa.Column("created_at", sa.DateTime, nullable=False),
        sa.Column("updated_at", sa.DateTime, nullable=False),
    )
    enable_row_level_security("users")
    now = datetime.now(UTC).replace(tzinfo=None)
    op.bulk_insert(
        users,
        [
            {
                "id": SAMPLE_DATA_PERSON_ID,
                "name": SAMPLE_DATA_PERSON_NAME,
                "email": None,
                "created_at": now,
                "updated_at": now,
            }
        ],
    )
    for table_name in RECORD_TABLES:
        add_changed_by(table_name)


def add_changed_by(table_name: str) -> None:
    """Added empty, filled with the sample-data person, then made required and linked.

    On SQLite the second step copies the table, which `migrate.py` does with foreign keys
    off, so the copy doesn't empty other tables' links to it (R2).
    """
    with op.batch_alter_table(table_name) as batch:
        for column in CHANGED_BY:
            batch.add_column(sa.Column(column, PERSON_ID, nullable=True))
    records = sa.table(table_name, *(sa.column(column, PERSON_ID) for column in CHANGED_BY))
    op.execute(records.update().values(dict.fromkeys(CHANGED_BY, SAMPLE_DATA_PERSON_ID)))
    with op.batch_alter_table(table_name) as batch:
        for column in CHANGED_BY:
            batch.alter_column(column, existing_type=PERSON_ID, nullable=False)
            # Postgres's own name for it, so a later migration can find it.
            batch.create_foreign_key(f"{table_name}_{column}_fkey", "users", [column], ["id"])


def downgrade() -> None:
    for table_name in RECORD_TABLES:
        with op.batch_alter_table(table_name) as batch:
            for column in CHANGED_BY:
                batch.drop_constraint(f"{table_name}_{column}_fkey", type_="foreignkey")
                batch.drop_column(column)
    op.drop_table("users")
