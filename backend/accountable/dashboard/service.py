"""Every dashboard figure, worked out in SQL. Month boundaries are worked out in Python,
so the SQL stays portable (no SQLite date functions)."""

from datetime import UTC, date, datetime, time, timedelta

from sqlalchemy import Connection, and_, case, func, select

from accountable import clock, stages
from accountable.activities import service as activities_service
from accountable.deals import service as deals_service
from accountable.tables import activities, deals

MONTHS = 12
DUE_SOON_DAYS = 7  # today and the 6 days after it
RECENT_COUNT = 10


def month_starts(today: date) -> list[date]:
    """The first day of each of the last 12 months, this one included, oldest first."""
    starts = []
    year, month = today.year, today.month
    for _ in range(MONTHS):
        starts.append(date(year, month, 1))
        year, month = (year, month - 1) if month > 1 else (year - 1, 12)
    return list(reversed(starts))


def next_month(start: date) -> date:
    return date(start.year + (start.month == 12), start.month % 12 + 1, 1)


def _local_midnight_utc(day: date) -> datetime:
    """The start of a local day, as a naive UTC time, to compare with stored times."""
    return datetime.combine(day, time()).astimezone(UTC).replace(tzinfo=None)


def _round_half_up(weighted: int) -> int:
    return (weighted + 50) // 100


def monthly(conn: Connection, today: date) -> list[dict]:
    starts = month_starts(today)
    end = next_month(starts[-1])
    month_index = case(
        *[
            (deals.c.close_date >= start, index)
            for index, start in reversed(list(enumerate(starts)))
        ],
    ).label("month_index")
    rows = conn.execute(
        select(
            month_index,
            func.count().label("deals_won"),
            func.sum(deals.c.value).label("revenue_won"),
        )
        .where(deals.c.stage == "won", deals.c.close_date >= starts[0], deals.c.close_date < end)
        .group_by(month_index)
    )
    by_index = {row.month_index: row for row in rows}
    return [
        {
            "month": start,
            "revenue_won": by_index[index].revenue_won if index in by_index else 0,
            "deals_won": by_index[index].deals_won if index in by_index else 0,
        }
        for index, start in enumerate(starts)
    ]


def funnel(conn: Connection, today: date) -> list[dict]:
    """Deals created in the 12-month window, by the furthest stage they reached (Lost never counts)."""
    window_start = _local_midnight_utc(month_starts(today)[0])
    furthest_rank = case(
        {stage: rank for stage, rank in stages.RANK.items()}, value=deals.c.furthest_stage
    )
    columns = []
    for stage in stages.FUNNEL:
        reached = furthest_rank >= stages.RANK[stage]
        columns.append(
            func.coalesce(func.sum(case((reached, deals.c.value), else_=0)), 0).label(
                f"{stage}_value"
            )
        )
        columns.append(
            func.coalesce(func.sum(case((reached, 1), else_=0)), 0).label(f"{stage}_count")
        )
    row = conn.execute(select(*columns).where(deals.c.created_at >= window_start)).mappings().one()
    return [
        {"stage": stage, "value": row[f"{stage}_value"], "count": row[f"{stage}_count"]}
        for stage in stages.FUNNEL
    ]


def open_by_stage(conn: Connection) -> list[dict]:
    rows = conn.execute(
        select(
            deals.c.stage,
            func.count().label("count"),
            func.sum(deals.c.value).label("value"),
            func.sum(deals_service.weighted).label("weighted"),
        )
        .where(deals.c.stage.in_(stages.OPEN))
        .group_by(deals.c.stage)
    )
    by_stage = {row.stage: row for row in rows}
    result = []
    for stage in stages.OPEN:
        row = by_stage.get(stage)
        result.append(
            {
                "stage": stage,
                "value": row.value if row else 0,
                "count": row.count if row else 0,
                "weighted": row.weighted if row else 0,
            }
        )
    return result


def follow_ups(conn: Connection, today: date) -> dict:
    open_follow_up = and_(activities.c.follow_up_date.is_not(None), activities.c.done.is_(False))
    overdue = conn.execute(
        activities_service.with_names.where(
            open_follow_up, activities.c.follow_up_date < today
        ).order_by(activities.c.follow_up_date, activities.c.id)
    ).mappings()
    due_soon = conn.execute(
        activities_service.with_names.where(
            open_follow_up,
            activities.c.follow_up_date >= today,
            activities.c.follow_up_date < today + timedelta(days=DUE_SOON_DAYS),
        ).order_by(activities.c.follow_up_date, activities.c.id)
    ).mappings()
    return {"overdue": [dict(row) for row in overdue], "due_soon": [dict(row) for row in due_soon]}


def recent_activity(conn: Connection, now: datetime) -> list[dict]:
    rows = conn.execute(
        activities_service.with_names.where(activities.c.occurred_at <= now)
        .order_by(
            activities.c.occurred_at.desc(), activities.c.created_at.desc(), activities.c.id.desc()
        )
        .limit(RECENT_COUNT)
    ).mappings()
    return [dict(row) for row in rows]


def dashboard(conn: Connection) -> dict:
    today = clock.today()
    months = monthly(conn, today)
    by_stage = open_by_stage(conn)
    return {
        "today": today,
        "kpis": {
            "revenue_won_this_month": months[-1]["revenue_won"],
            "revenue_won_last_month": months[-2]["revenue_won"],
            "deals_won_this_month": months[-1]["deals_won"],
            "deals_won_last_month": months[-2]["deals_won"],
            "open_value": sum(stage["value"] for stage in by_stage),
            "open_count": sum(stage["count"] for stage in by_stage),
            "expected_revenue": _round_half_up(sum(stage["weighted"] for stage in by_stage)),
        },
        "monthly": months,
        "funnel": funnel(conn, today),
        "open_by_stage": [
            {
                **{k: v for k, v in stage.items() if k != "weighted"},
                "expected_revenue": _round_half_up(stage["weighted"]),
            }
            for stage in by_stage
        ],
        "follow_ups": follow_ups(conn, today),
        "recent_activity": recent_activity(conn, clock.now()),
    }
