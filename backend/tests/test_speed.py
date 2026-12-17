"""Speed with 5,000 rows in each table. The limits are twice the targets in the spec (R10)."""

import random
import time
from datetime import timedelta

import pytest
from accountable import seed, stages, tables
from accountable.contacts.service import SORT_KEYS as CONTACT_SORTS
from accountable.deals.service import SORT_KEYS as DEAL_SORTS
from accountable.organizations.service import SORT_KEYS as ORG_SORTS
from conftest import NOW, TODAY
from sqlalchemy import insert

ROWS = 5_000
TABLE_LIMIT = 1.0  # target 0.5 s
DASHBOARD_LIMIT = 2.0  # target 1 s


def fill(engine) -> None:
    rng = random.Random(7)
    words = [
        "North",
        "Bright",
        "Iron",
        "Pine",
        "Lumen",
        "Harrow",
        "Kestrel",
        "Salt",
        "Fern",
        "Orchard",
    ]
    with engine.begin() as conn:
        conn.execute(
            insert(tables.organizations),
            [
                {
                    "name": f"{rng.choice(words)} {rng.choice(words)} {i}",
                    "industry": rng.choice(["Software", "Retail", None]),
                    "website": None if i % 4 == 0 else f"www.org{i}.test",
                    "created_at": NOW,
                    "updated_at": NOW,
                    **seed.BY_SAMPLE_DATA,
                }
                for i in range(ROWS)
            ],
        )
        conn.execute(
            insert(tables.contacts),
            [
                {
                    "name": f"Person {i}",
                    "email": f"p{i}@x.test",
                    "phone": None if i % 3 == 0 else f"555 {i:04d}",
                    "job_title": rng.choice(["Manager", "Director", None]),
                    "organization_id": rng.randint(1, ROWS) if i % 10 else None,
                    "status": rng.choice(["lead", "qualified", "customer"]),
                    "created_at": NOW,
                    "updated_at": NOW,
                    **seed.BY_SAMPLE_DATA,
                }
                for i in range(ROWS)
            ],
        )
        deal_rows = []
        for i in range(ROWS):
            stage = rng.choice(stages.STAGES)
            deal_rows.append(
                {
                    "name": f"Deal {i}",
                    "organization_id": rng.randint(1, ROWS),
                    "contact_id": rng.randint(1, ROWS),
                    "stage": stage,
                    "value": rng.randint(2_000, 150_000),
                    "probability": stages.USUAL_PROBABILITY[stage],
                    "close_date": TODAY + timedelta(days=rng.randint(-360, 120)),
                    "position": i,
                    "furthest_stage": stages.initial_furthest(stage),
                    "created_at": NOW - timedelta(days=rng.randint(0, 400)),
                    "updated_at": NOW,
                    **seed.BY_SAMPLE_DATA,
                }
            )
        conn.execute(insert(tables.deals), deal_rows)
        conn.execute(
            insert(tables.activities),
            [
                {
                    "type": "note",
                    "description": f"Activity {i}",
                    "occurred_at": NOW - timedelta(hours=rng.randint(0, 5000)),
                    "logged_on": "contact",
                    "contact_id": rng.randint(1, ROWS),
                    "deal_id": None,
                    "follow_up_date": TODAY + timedelta(days=rng.randint(-30, 30))
                    if i % 5 == 0
                    else None,
                    "done": False,
                    "created_at": NOW,
                    "updated_at": NOW,
                    **seed.BY_SAMPLE_DATA,
                }
                for i in range(ROWS)
            ],
        )


def timed(client, path: str, params: dict | None = None) -> float:
    start = time.perf_counter()
    response = client.get(path, params=params)
    elapsed = time.perf_counter() - start
    assert response.status_code == 200, response.text
    return elapsed


@pytest.mark.speed
def test_speed_with_5000_rows_per_table(engine, client):
    fill(engine)
    slow = []

    def check(path: str, params: dict | None, limit: float) -> None:
        timed(client, path, params)  # warm up
        elapsed = timed(client, path, params)
        if elapsed > limit:
            slow.append(f"{path} {params}: {elapsed:.2f} s")

    for path, sorts in (
        ("/api/organizations", ORG_SORTS),
        ("/api/contacts", CONTACT_SORTS),
        ("/api/deals", DEAL_SORTS),
    ):
        check(path, {"q": "north"}, TABLE_LIMIT)
        check(path, {"q": "1"}, TABLE_LIMIT)
        check(path, {"page": 150, "page_size": 25}, TABLE_LIMIT)
        for sort in sorts:
            for order in ("asc", "desc"):
                check(
                    path, {"sort": sort, "order": order, "page": 3, "page_size": 100}, TABLE_LIMIT
                )
    check("/api/contacts", {"status": "lead", "q": "person"}, TABLE_LIMIT)
    # The search in the top bar: a common word, a rare one, and one in every name.
    for q in ("north", "kestrel 4", "1"):
        check("/api/search", {"q": q}, TABLE_LIMIT)
    check("/api/activities", {"contact_id": 42}, TABLE_LIMIT)
    check("/api/dashboard", None, DASHBOARD_LIMIT)
    check("/api/pipeline", None, DASHBOARD_LIMIT)
    assert slow == []
