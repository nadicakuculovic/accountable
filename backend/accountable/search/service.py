"""The search in the top bar: organizations, contacts and deals by part of their name (search.md).

It reads the three tables itself and imports no other feature."""

from sqlalchemy import ColumnElement, Connection, Select, case, func, select

from accountable.listing import LIKE_ESCAPE, escape_like
from accountable.tables import contacts, deals, organizations

GROUP_SIZE = 5
GROUPS = ("organizations", "contacts", "deals")

_organizations = select(organizations.c.id, organizations.c.name, organizations.c.industry)
_contacts = select(
    contacts.c.id, contacts.c.name, organizations.c.name.label("organization_name")
).select_from(contacts.outerjoin(organizations, contacts.c.organization_id == organizations.c.id))
_deals = select(
    deals.c.id,
    deals.c.name,
    organizations.c.name.label("organization_name"),
    deals.c.stage,
).select_from(deals.outerjoin(organizations, deals.c.organization_id == organizations.c.id))

_QUERIES = {
    "organizations": (_organizations, organizations.c.name, organizations.c.id),
    "contacts": (_contacts, contacts.c.name, contacts.c.id),
    "deals": (_deals, deals.c.name, deals.c.id),
}


def search(conn: Connection, q: str) -> dict:
    """Each group's first five matches and its total. An empty q matches nothing."""
    text = q.strip()
    if not text:
        return {group: {"items": [], "total": 0} for group in GROUPS}
    return {
        group: _group(conn, query, name, id_column, text)
        for group, (query, name, id_column) in _QUERIES.items()
    }


def _group(
    conn: Connection, query: Select, name: ColumnElement, id_column: ColumnElement, text: str
) -> dict:
    escaped = escape_like(text)
    matches = query.where(name.ilike(f"%{escaped}%", escape=LIKE_ESCAPE))
    starts_with_text = name.ilike(f"{escaped}%", escape=LIKE_ESCAPE)
    rows = conn.execute(
        matches.order_by(case((starts_with_text, 0), else_=1), func.lower(name), id_column).limit(
            GROUP_SIZE
        )
    ).mappings()
    total = conn.scalar(select(func.count()).select_from(matches.subquery())) or 0
    return {"items": [dict(row) for row in rows], "total": total}
