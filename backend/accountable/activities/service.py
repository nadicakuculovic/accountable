"""Activities: logging on a contact or a deal, stage-change entries, timelines, edit and delete."""

from sqlalchemy import Connection, delete, func, insert, select, update

from accountable import clock, stages
from accountable.errors import Conflict, Invalid, NotFound
from accountable.tables import activities, contacts, deals, users

TIMELINE_PAGE_SIZE = 50
STAGE_CHANGE_LOCKED = "Stage-change entries can't be edited or deleted"

_added_by = users.alias("added_by")
_changed_by = users.alias("changed_by")

# With the names of its contact and deal, and of who added and last changed it.
with_names = select(
    activities,
    contacts.c.name.label("contact_name"),
    deals.c.name.label("deal_name"),
    _added_by.c.name.label("created_by_name"),
    _changed_by.c.name.label("updated_by_name"),
).select_from(
    activities.outerjoin(contacts, activities.c.contact_id == contacts.c.id)
    .outerjoin(deals, activities.c.deal_id == deals.c.id)
    .join(_added_by, activities.c.created_by == _added_by.c.id)
    .join(_changed_by, activities.c.updated_by == _changed_by.c.id)
)


def get(conn: Connection, activity_id: int) -> dict:
    row = conn.execute(with_names.where(activities.c.id == activity_id)).mappings().first()
    if row is None:
        raise NotFound("Activity")
    return dict(row)


def _deal_contact(conn: Connection, deal_id: int) -> tuple[bool, int | None]:
    row = conn.execute(select(deals.c.id, deals.c.contact_id).where(deals.c.id == deal_id)).first()
    return (row is not None, row.contact_id if row else None)


def _check_tied_deal(conn: Connection, contact_id: int, deal_id: int | None) -> None:
    """An activity logged on a contact can be tied only to a deal where they are the main contact."""
    if deal_id is None:
        return
    found, main_contact = _deal_contact(conn, deal_id)
    if not found or main_contact != contact_id:
        raise Invalid("deal_id", "Choose one of this contact's deals")


def log(conn: Connection, data: dict, *, person_id: str) -> dict:
    now = clock.now()
    logged_on = data["logged_on"]
    if logged_on == "contact":
        contact_id = data.get("contact_id")
        if (
            contact_id is None
            or conn.scalar(select(contacts.c.id).where(contacts.c.id == contact_id)) is None
        ):
            raise Invalid("contact_id", "Choose a contact")
        deal_id = data.get("deal_id")
        _check_tied_deal(conn, contact_id, deal_id)
    else:
        deal_id = data.get("deal_id")
        found, contact_id = _deal_contact(conn, deal_id) if deal_id is not None else (False, None)
        if not found:
            raise Invalid("deal_id", "Choose a deal")
    new_id = conn.execute(
        insert(activities)
        .values(
            type=data["type"],
            description=data["description"],
            occurred_at=data.get("occurred_at") or now,
            logged_on=logged_on,
            contact_id=contact_id,
            deal_id=deal_id,
            follow_up_date=data.get("follow_up_date"),
            done=False,
            created_at=now,
            updated_at=now,
            created_by=person_id,
            updated_by=person_id,
        )
        .returning(activities.c.id)
    ).scalar_one()
    return get(conn, new_id)


def add_stage_change(
    conn: Connection,
    deal_id: int,
    contact_id: int | None,
    from_stage: str,
    to_stage: str,
    *,
    person_id: str,
) -> int:
    """The entry is added by the person who moved the deal."""
    now = clock.now()
    return conn.execute(
        insert(activities)
        .values(
            type="stage_change",
            description=stages.moved_text(from_stage, to_stage),
            occurred_at=now,
            logged_on="deal",
            contact_id=contact_id,
            deal_id=deal_id,
            done=False,
            from_stage=from_stage,
            to_stage=to_stage,
            created_at=now,
            updated_at=now,
            created_by=person_id,
            updated_by=person_id,
        )
        .returning(activities.c.id)
    ).scalar_one()


def timeline(
    conn: Connection, *, contact_id: int | None = None, deal_id: int | None = None, page: int = 1
) -> dict:
    """Newest first by when it happened; ties newest-created first. 50 at a time."""
    if (contact_id is None) == (deal_id is None):
        raise Invalid("contact_id", "Give a contact_id or a deal_id")
    if page < 1:
        raise Invalid("page", "Pages start at 1")
    where = (
        activities.c.contact_id == contact_id
        if contact_id is not None
        else activities.c.deal_id == deal_id
    )
    total = conn.scalar(select(func.count()).select_from(activities).where(where)) or 0
    rows = conn.execute(
        with_names.where(where)
        .order_by(
            activities.c.occurred_at.desc(), activities.c.created_at.desc(), activities.c.id.desc()
        )
        .limit(TIMELINE_PAGE_SIZE)
        .offset((page - 1) * TIMELINE_PAGE_SIZE)
    ).mappings()
    return {
        "items": [dict(row) for row in rows],
        "total": total,
        "page": page,
        "page_size": TIMELINE_PAGE_SIZE,
    }


def update_(conn: Connection, activity_id: int, changes: dict, *, person_id: str) -> dict:
    """Marking a follow-up done or not done is a change like any other."""
    current = get(conn, activity_id)
    if current["type"] == "stage_change":
        raise Conflict(STAGE_CHANGE_LOCKED)
    if "deal_id" in changes:
        if current["logged_on"] == "deal":
            if changes["deal_id"] != current["deal_id"]:
                raise Invalid(
                    "deal_id", "This activity was logged on its deal, so the deal can't change"
                )
            changes.pop("deal_id")
        else:
            _check_tied_deal(conn, current["contact_id"], changes["deal_id"])
    if changes:
        conn.execute(
            update(activities)
            .where(activities.c.id == activity_id)
            .values(**changes, updated_at=clock.now(), updated_by=person_id)
        )
    return get(conn, activity_id)


def delete_(conn: Connection, activity_id: int) -> None:
    current = get(conn, activity_id)
    if current["type"] == "stage_change":
        raise Conflict(STAGE_CHANGE_LOCKED)
    conn.execute(delete(activities).where(activities.c.id == activity_id))
