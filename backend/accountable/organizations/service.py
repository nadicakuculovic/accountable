"""Organizations: create, read, update, list and delete."""

from sqlalchemy import Connection, delete, func, insert, select, update

from accountable import clock, listing
from accountable.errors import NotFound
from accountable.tables import contacts, deals, organizations, users

_added_by = users.alias("added_by")
_changed_by = users.alias("changed_by")

_contact_count = (
    select(func.count())
    .where(contacts.c.organization_id == organizations.c.id)
    .correlate(organizations)
    .scalar_subquery()
)
_deal_count = (
    select(func.count())
    .where(deals.c.organization_id == organizations.c.id)
    .correlate(organizations)
    .scalar_subquery()
)

_base = select(
    organizations,
    _contact_count.label("contact_count"),
    _deal_count.label("deal_count"),
    _added_by.c.name.label("created_by_name"),
    _changed_by.c.name.label("updated_by_name"),
).select_from(
    organizations.join(_added_by, organizations.c.created_by == _added_by.c.id).join(
        _changed_by, organizations.c.updated_by == _changed_by.c.id
    )
)

SORT_KEYS = {
    "name": func.lower(organizations.c.name),
    "industry": func.lower(organizations.c.industry),
    "website": func.lower(organizations.c.website),
    "contact_count": _contact_count,
    "deal_count": _deal_count,
}


def get(conn: Connection, organization_id: int) -> dict:
    row = conn.execute(_base.where(organizations.c.id == organization_id)).mappings().first()
    if row is None:
        raise NotFound("Organization")
    return dict(row)


def exists(conn: Connection, organization_id: int) -> bool:
    return (
        conn.scalar(select(organizations.c.id).where(organizations.c.id == organization_id))
        is not None
    )


def create(conn: Connection, data: dict, *, person_id: str) -> dict:
    now = clock.now()
    new_id = conn.execute(
        insert(organizations)
        .values(**data, created_at=now, updated_at=now, created_by=person_id, updated_by=person_id)
        .returning(organizations.c.id)
    ).scalar_one()
    return get(conn, new_id)


def update_(conn: Connection, organization_id: int, changes: dict, *, person_id: str) -> dict:
    get(conn, organization_id)
    if changes:
        conn.execute(
            update(organizations)
            .where(organizations.c.id == organization_id)
            .values(**changes, updated_at=clock.now(), updated_by=person_id)
        )
    return get(conn, organization_id)


def list_(
    conn: Connection,
    *,
    q: str = "",
    sort: str = "name",
    order: str = "asc",
    page: int = 1,
    page_size: int = 25,
) -> dict:
    listing.check_params(sort, order, page, page_size, SORT_KEYS)
    query = _base
    found = listing.search_filter(
        q, [organizations.c.name, organizations.c.industry, organizations.c.website]
    )
    if found is not None:
        query = query.where(found)
    return listing.fetch_page(
        conn,
        query,
        sort_expression=SORT_KEYS[sort],
        order=order,
        id_column=organizations.c.id,
        page=page,
        page_size=page_size,
    )


def industries(conn: Connection) -> list[str]:
    # GROUP BY, not DISTINCT: Postgres turns down DISTINCT with an ORDER BY on lower(industry),
    # which isn't in the select list. SQLite allows it.
    industry = organizations.c.industry
    rows = conn.execute(
        select(industry)
        .where(industry.is_not(None))
        .group_by(industry)
        .order_by(func.lower(industry), industry)
    ).scalars()
    return list(rows)


def delete_(conn: Connection, organization_id: int) -> None:
    """Its contacts and deals stay, unlinked by the SET NULL foreign keys."""
    get(conn, organization_id)
    conn.execute(delete(organizations).where(organizations.c.id == organization_id))
