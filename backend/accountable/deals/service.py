"""Deals: create, read, update, list, delete, and change_stage, the one function for every stage change."""

from datetime import date

from sqlalchemy import (
    ColumnElement,
    Connection,
    and_,
    case,
    delete,
    func,
    insert,
    literal,
    select,
    update,
)

from accountable import clock, listing, stages
from accountable.activities import service as activities_service
from accountable.contacts import service as contacts_service
from accountable.errors import Invalid, NotFound
from accountable.tables import activities, contacts, deals, organizations, users

_added_by = users.alias("added_by")
_changed_by = users.alias("changed_by")


def round_half_up(dollar_percent: ColumnElement) -> ColumnElement:
    """value x probability is in dollar-percents. Round half up once, in whole numbers.
    The values are never negative, so integer division is floor division."""
    return (dollar_percent + 50) // 100


# A deal's expected revenue in whole dollars. Totals sum value x probability first, then round once.
weighted = deals.c.value * deals.c.probability
expected_revenue = round_half_up(weighted)

stage_rank = case({stage: rank for stage, rank in stages.RANK.items()}, value=deals.c.stage)


def is_late(today: date) -> ColumnElement:
    """Open, with a close date before today."""
    return and_(
        deals.c.stage.in_(stages.OPEN),
        deals.c.close_date.is_not(None),
        deals.c.close_date < today,
    )


def _base(today: date):
    return select(
        deals,
        organizations.c.name.label("organization_name"),
        contacts.c.name.label("contact_name"),
        expected_revenue.label("expected_revenue"),
        case((is_late(today), literal(True)), else_=literal(False)).label("is_late"),
        _added_by.c.name.label("created_by_name"),
        _changed_by.c.name.label("updated_by_name"),
    ).select_from(
        deals.outerjoin(organizations, deals.c.organization_id == organizations.c.id)
        .outerjoin(contacts, deals.c.contact_id == contacts.c.id)
        .join(_added_by, deals.c.created_by == _added_by.c.id)
        .join(_changed_by, deals.c.updated_by == _changed_by.c.id)
    )


SORT_KEYS = {
    "name": func.lower(deals.c.name),
    "organization": func.lower(organizations.c.name),
    "contact": func.lower(contacts.c.name),
    "stage": stage_rank,
    "value": deals.c.value,
    "probability": deals.c.probability,
    "expected_revenue": expected_revenue,
    "close_date": deals.c.close_date,
}


def _row(row) -> dict:
    deal = dict(row)
    deal["is_late"] = bool(deal["is_late"])
    return deal


def get(conn: Connection, deal_id: int) -> dict:
    row = conn.execute(_base(clock.today()).where(deals.c.id == deal_id)).mappings().first()
    if row is None:
        raise NotFound("Deal")
    deal = _row(row)
    deal["logged_activity_count"] = conn.scalar(
        select(func.count()).where(
            activities.c.logged_on == "deal", activities.c.deal_id == deal_id
        )
    )
    return deal


def top_position(conn: Connection, stage: str) -> int:
    """A position above every card in the stage's column."""
    lowest = conn.scalar(select(func.min(deals.c.position)).where(deals.c.stage == stage))
    return 0 if lowest is None else lowest - 1


def _check_links(conn: Connection, data: dict) -> None:
    organization_id = data.get("organization_id")
    if organization_id is not None and not conn.scalar(
        select(organizations.c.id).where(organizations.c.id == organization_id)
    ):
        raise Invalid("organization_id", "Choose an organization that exists")
    contact_id = data.get("contact_id")
    if contact_id is not None and not contacts_service.exists(conn, contact_id):
        raise Invalid("contact_id", "Choose a contact that exists")


def create(conn: Connection, data: dict, *, person_id: str) -> dict:
    """At the top of its column. Created at Won or Lost: an empty close date becomes today,
    and Won makes the main contact a customer. Creating isn't a stage change, so no entry."""
    _check_links(conn, data)
    stage = data["stage"]
    probability = data.get("probability")
    if probability is None:
        probability = stages.USUAL_PROBABILITY[stage]
    close_date = data.get("close_date")
    if stage in stages.CLOSED and close_date is None:
        close_date = clock.today()
    now = clock.now()
    new_id = conn.execute(
        insert(deals)
        .values(
            name=data["name"],
            organization_id=data["organization_id"],
            contact_id=data.get("contact_id"),
            stage=stage,
            value=data["value"],
            probability=probability,
            close_date=close_date,
            position=top_position(conn, stage),
            furthest_stage=stages.initial_furthest(stage),
            created_at=now,
            updated_at=now,
            created_by=person_id,
            updated_by=person_id,
        )
        .returning(deals.c.id)
    ).scalar_one()
    new_customer = (
        contacts_service.make_customer(conn, data.get("contact_id"), person_id=person_id)
        if stage == "won"
        else None
    )
    return {**get(conn, new_id), "new_customer": new_customer}


def change_stage(
    conn: Connection,
    deal_id: int,
    new_stage: str,
    probability: int | None = None,
    close_date: date | None = None,
    *,
    person_id: str,
) -> dict | None:
    """Every stage change goes through here. Returns the contact who became a customer, if one did.
    Every row it changes or adds is credited to person_id, the person who moved the deal."""
    current = conn.execute(select(deals).where(deals.c.id == deal_id)).mappings().first()
    if current is None:
        raise NotFound("Deal")
    old_stage = current["stage"]
    # 1. A call that doesn't change the stage changes nothing.
    if new_stage == old_stage:
        return None
    values: dict = {
        # 2. The probability given, or else the stage's usual one.
        "stage": new_stage,
        "probability": probability
        if probability is not None
        else stages.USUAL_PROBABILITY[new_stage],
        # 4. Raise furthest_stage. Lost never raises it.
        "furthest_stage": stages.furthest(current["furthest_stage"], new_stage),
        # 7. The top of its new column.
        "position": top_position(conn, new_stage),
        "updated_at": clock.now(),
        "updated_by": person_id,
    }
    # 3. Won or Lost: the close date given, or else today.
    if new_stage in stages.CLOSED:
        values["close_date"] = close_date if close_date is not None else clock.today()
    conn.execute(update(deals).where(deals.c.id == deal_id).values(**values))
    # 5. The entry, linked to the deal's current main contact.
    activities_service.add_stage_change(
        conn, deal_id, current["contact_id"], old_stage, new_stage, person_id=person_id
    )
    # 6. On Won, the main contact becomes a customer.
    if new_stage == "won":
        return contacts_service.make_customer(conn, current["contact_id"], person_id=person_id)
    return None


def update_(conn: Connection, deal_id: int, changes: dict, *, person_id: str) -> dict:
    current = get(conn, deal_id)
    if (
        "organization_id" in changes
        and changes["organization_id"] is None
        and current["organization_id"] is not None
    ):
        raise Invalid("organization_id", "Choose an organization")
    _check_links(conn, changes)
    new_stage = changes.pop("stage", None)
    stage_changes = new_stage is not None and new_stage != current["stage"]
    probability = changes.pop("probability", None) if stage_changes else None
    # The other fields first, so the stage-change entry links to the new main contact.
    if changes:
        conn.execute(
            update(deals)
            .where(deals.c.id == deal_id)
            .values(**changes, updated_at=clock.now(), updated_by=person_id)
        )
    new_customer = None
    if stage_changes:
        new_customer = change_stage(
            conn,
            deal_id,
            new_stage,
            probability=probability,
            close_date=changes.get("close_date"),
            person_id=person_id,
        )
    return {**get(conn, deal_id), "new_customer": new_customer}


def list_(
    conn: Connection,
    *,
    q: str = "",
    sort: str = "name",
    order: str = "asc",
    page: int = 1,
    page_size: int = 25,
    organization_id: int | None = None,
    contact_id: int | None = None,
) -> dict:
    listing.check_params(sort, order, page, page_size, SORT_KEYS)
    query = _base(clock.today())
    if organization_id is not None:
        query = query.where(deals.c.organization_id == organization_id)
    if contact_id is not None:
        query = query.where(deals.c.contact_id == contact_id)
    found = listing.search_filter(q, [deals.c.name, organizations.c.name, contacts.c.name])
    if found is not None:
        query = query.where(found)
    result = listing.fetch_page(
        conn,
        query,
        sort_expression=SORT_KEYS[sort],
        order=order,
        id_column=deals.c.id,
        page=page,
        page_size=page_size,
    )
    result["items"] = [_row(item) for item in result["items"]]
    return result


def delete_(conn: Connection, deal_id: int) -> None:
    """Activities logged on the deal go, stage changes included. Activities logged on a
    contact and tied to the deal stay, untied by the SET NULL foreign key."""
    get(conn, deal_id)
    conn.execute(
        delete(activities).where(activities.c.logged_on == "deal", activities.c.deal_id == deal_id)
    )
    conn.execute(delete(deals).where(deals.c.id == deal_id))
