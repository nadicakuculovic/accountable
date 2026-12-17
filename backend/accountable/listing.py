"""Search, sort and paging, shared by the organizations, contacts and deals tables."""

from collections.abc import Mapping, Sequence
from typing import Any

from pydantic import BaseModel
from sqlalchemy import ColumnElement, Connection, Select, and_, func, or_, select

from accountable.errors import Invalid

PAGE_SIZES = (25, 50, 100)


class Page[T](BaseModel):
    items: list[T]
    total: int
    page: int
    page_size: int


# Marks % and _ in a LIKE pattern as plain characters. Pass it as `ilike(..., escape=LIKE_ESCAPE)`.
LIKE_ESCAPE = "\\"


def escape_like(term: str) -> str:
    """The term as part of a LIKE pattern, with its % and _ matched as plain characters."""
    return (
        term.replace(LIKE_ESCAPE, LIKE_ESCAPE * 2)
        .replace("%", f"{LIKE_ESCAPE}%")
        .replace("_", f"{LIKE_ESCAPE}_")
    )


def search_filter(q: str | None, columns: Sequence[ColumnElement]) -> ColumnElement | None:
    """Every word in q must appear in at least one column, ignoring case.
    % and _ are matched as plain characters."""
    terms = (q or "").split()
    if not terms:
        return None
    clauses = []
    for term in terms:
        pattern = f"%{escape_like(term)}%"
        clauses.append(or_(*(column.ilike(pattern, escape=LIKE_ESCAPE) for column in columns)))
    return and_(*clauses)


def check_params(
    sort: str, order: str, page: int, page_size: int, sort_keys: Mapping[str, Any]
) -> None:
    if sort not in sort_keys:
        raise Invalid("sort", f"Sort by one of: {', '.join(sort_keys)}")
    if order not in ("asc", "desc"):
        raise Invalid("order", "Order is asc or desc")
    if page < 1:
        raise Invalid("page", "Pages start at 1")
    if page_size not in PAGE_SIZES:
        raise Invalid("page_size", "Show 25, 50 or 100 rows")


def fetch_page(
    conn: Connection,
    query: Select,
    *,
    sort_expression: ColumnElement,
    order: str,
    id_column: ColumnElement,
    page: int,
    page_size: int,
) -> dict:
    """Sort with empty values last and ties broken by id, so paging never skips or repeats a row."""
    total = conn.scalar(select(func.count()).select_from(query.order_by(None).subquery())) or 0
    direction = sort_expression.desc() if order == "desc" else sort_expression.asc()
    rows = conn.execute(
        query.order_by(direction.nulls_last(), id_column.asc())
        .limit(page_size)
        .offset((page - 1) * page_size)
    ).mappings()
    return {
        "items": [dict(row) for row in rows],
        "total": total,
        "page": page,
        "page_size": page_size,
    }
