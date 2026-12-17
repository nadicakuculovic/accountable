"""Contacts: create, read, update, list, delete, and becoming a customer."""

from sqlalchemy import Connection, case, delete, func, insert, select, update

from accountable import clock, listing
from accountable.errors import Invalid, NotFound
from accountable.tables import activities, contacts, deals, organizations, users

_added_by = users.alias("added_by")
_changed_by = users.alias("changed_by")

_base = select(
    contacts,
    organizations.c.name.label("organization_name"),
    _added_by.c.name.label("created_by_name"),
    _changed_by.c.name.label("updated_by_name"),
).select_from(
    contacts.outerjoin(organizations, contacts.c.organization_id == organizations.c.id)
    .join(_added_by, contacts.c.created_by == _added_by.c.id)
    .join(_changed_by, contacts.c.updated_by == _changed_by.c.id)
)

_status_rank = case({"lead": 0, "qualified": 1, "customer": 2}, value=contacts.c.status)

SORT_KEYS = {
    "name": func.lower(contacts.c.name),
    "organization": func.lower(organizations.c.name),
    "job_title": func.lower(contacts.c.job_title),
    "email": func.lower(contacts.c.email),
    "phone": contacts.c.phone,
    "status": _status_rank,
}


def get(conn: Connection, contact_id: int) -> dict:
    row = conn.execute(_base.where(contacts.c.id == contact_id)).mappings().first()
    if row is None:
        raise NotFound("Contact")
    return dict(row)


def get_detail(conn: Connection, contact_id: int) -> dict:
    """With the counts the delete message needs."""
    contact = get(conn, contact_id)
    contact["deal_count"] = conn.scalar(
        select(func.count()).where(deals.c.contact_id == contact_id)
    )
    contact["logged_activity_count"] = conn.scalar(
        select(func.count()).where(
            activities.c.logged_on == "contact", activities.c.contact_id == contact_id
        )
    )
    return contact


def exists(conn: Connection, contact_id: int) -> bool:
    return conn.scalar(select(contacts.c.id).where(contacts.c.id == contact_id)) is not None


def _check_organization(conn: Connection, data: dict) -> None:
    organization_id = data.get("organization_id")
    if organization_id is not None:
        found = conn.scalar(select(organizations.c.id).where(organizations.c.id == organization_id))
        if found is None:
            raise Invalid("organization_id", "Choose an organization that exists")


def create(conn: Connection, data: dict, *, person_id: str) -> dict:
    _check_organization(conn, data)
    now = clock.now()
    new_id = conn.execute(
        insert(contacts)
        .values(**data, created_at=now, updated_at=now, created_by=person_id, updated_by=person_id)
        .returning(contacts.c.id)
    ).scalar_one()
    return get_detail(conn, new_id)


def update_(conn: Connection, contact_id: int, changes: dict, *, person_id: str) -> dict:
    get(conn, contact_id)
    _check_organization(conn, changes)
    if changes:
        conn.execute(
            update(contacts)
            .where(contacts.c.id == contact_id)
            .values(**changes, updated_at=clock.now(), updated_by=person_id)
        )
    return get_detail(conn, contact_id)


def list_(
    conn: Connection,
    *,
    q: str = "",
    sort: str = "name",
    order: str = "asc",
    page: int = 1,
    page_size: int = 25,
    status: str | None = None,
    organization_id: int | None = None,
) -> dict:
    listing.check_params(sort, order, page, page_size, SORT_KEYS)
    query = _base
    if status:
        if status not in ("lead", "qualified", "customer"):
            raise Invalid("status", "Status is lead, qualified or customer")
        query = query.where(contacts.c.status == status)
    if organization_id is not None:
        query = query.where(contacts.c.organization_id == organization_id)
    found = listing.search_filter(
        q,
        [
            contacts.c.name,
            contacts.c.email,
            contacts.c.phone,
            contacts.c.job_title,
            organizations.c.name,
        ],
    )
    if found is not None:
        query = query.where(found)
    return listing.fetch_page(
        conn,
        query,
        sort_expression=SORT_KEYS[sort],
        order=order,
        id_column=contacts.c.id,
        page=page,
        page_size=page_size,
    )


def delete_(conn: Connection, contact_id: int) -> None:
    """Activities logged on the contact go. Their deals, and activities logged on a deal,
    stay and are unlinked by the SET NULL foreign keys."""
    get(conn, contact_id)
    conn.execute(
        delete(activities).where(
            activities.c.logged_on == "contact", activities.c.contact_id == contact_id
        )
    )
    conn.execute(delete(contacts).where(contacts.c.id == contact_id))


def make_customer(conn: Connection, contact_id: int | None, *, person_id: str) -> dict | None:
    """Makes the contact a customer, credited to the person who won the deal.
    Returns {id, name} if the status changed, otherwise None."""
    if contact_id is None:
        return None
    row = conn.execute(
        select(contacts.c.id, contacts.c.name, contacts.c.status).where(contacts.c.id == contact_id)
    ).first()
    if row is None or row.status == "customer":
        return None
    conn.execute(
        update(contacts)
        .where(contacts.c.id == contact_id)
        .values(status="customer", updated_at=clock.now(), updated_by=person_id)
    )
    return {"id": row.id, "name": row.name}
