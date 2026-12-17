"""The board: card positions, moving a card, and the columns with their totals."""

from datetime import timedelta

from sqlalchemy import Connection, func, or_, select, update

from accountable import clock, stages
from accountable.deals import service
from accountable.errors import Invalid, NotFound
from accountable.tables import deals, organizations

RECENT_DAYS = 30


def move(
    conn: Connection, deal_id: int, stage: str, before_deal_id: int | None, *, person_id: str
) -> dict:
    """Places the deal just before before_deal_id in the stage's column, or at the bottom for None.
    Only a move to another column is a change by person_id: within a column, only positions change."""
    current_stage = conn.scalar(select(deals.c.stage).where(deals.c.id == deal_id))
    if current_stage is None:
        raise NotFound("Deal")
    if stage not in stages.STAGES:
        raise Invalid("stage", "Choose a stage")
    if before_deal_id is not None:
        before_stage = conn.scalar(select(deals.c.stage).where(deals.c.id == before_deal_id))
        if before_deal_id == deal_id or before_stage != stage:
            raise Invalid("before_deal_id", "Drop the card next to another card in the same column")

    new_customer = service.change_stage(conn, deal_id, stage, person_id=person_id)

    # Rewrite every position in the column, from 0 up, Won and Lost deals that are off the board included.
    others = (
        conn.execute(
            select(deals.c.id)
            .where(deals.c.stage == stage, deals.c.id != deal_id)
            .order_by(deals.c.position, deals.c.id)
        )
        .scalars()
        .all()
    )
    index = others.index(before_deal_id) if before_deal_id is not None else len(others)
    order = [*others[:index], deal_id, *others[index:]]
    for position, card_id in enumerate(order):
        conn.execute(update(deals).where(deals.c.id == card_id).values(position=position))

    return {**service.get(conn, deal_id), "new_customer": new_customer}


def pipeline(conn: Connection) -> dict:
    today = clock.today()
    recent = today - timedelta(days=RECENT_DAYS)
    on_board = or_(
        deals.c.stage.in_(stages.OPEN),
        (deals.c.stage.in_(stages.CLOSED)) & (deals.c.close_date >= recent),
    )
    rows = conn.execute(
        select(
            deals.c.id,
            deals.c.name,
            organizations.c.name.label("organization_name"),
            deals.c.stage,
            deals.c.value,
            deals.c.probability,
            deals.c.close_date,
            service.is_late(today).label("is_late"),
        )
        .select_from(deals.outerjoin(organizations, deals.c.organization_id == organizations.c.id))
        .where(on_board)
        .order_by(deals.c.position, deals.c.id)
    ).mappings()

    cards: dict[str, list[dict]] = {stage: [] for stage in stages.STAGES}
    for row in rows:
        cards[row["stage"]].append({**row, "is_late": bool(row["is_late"])})

    totals = {
        row.stage: row
        for row in conn.execute(
            select(
                deals.c.stage,
                func.count().label("count"),
                func.coalesce(func.sum(deals.c.value), 0).label("value"),
                func.coalesce(func.sum(service.weighted), 0).label("weighted"),
            )
            .where(on_board)
            .group_by(deals.c.stage)
        )
    }

    def round_half_up(weighted: int) -> int:
        # The same rounding as the SQL expression, for sums already added up in SQL.
        return (weighted + 50) // 100

    columns = []
    for stage in stages.STAGES:
        total = totals.get(stage)
        columns.append(
            {
                "stage": stage,
                "count": total.count if total else 0,
                "value": total.value if total else 0,
                "expected_revenue": round_half_up(total.weighted) if total else 0,
                "cards": cards[stage],
            }
        )
    open_totals = [totals[stage] for stage in stages.OPEN if stage in totals]
    return {
        "today": today,
        "columns": columns,
        "open": {
            "count": sum(t.count for t in open_totals),
            "value": sum(t.value for t in open_totals),
            "expected_revenue": round_half_up(sum(t.weighted for t in open_totals)),
        },
    }
