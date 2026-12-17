from datetime import timedelta

import pytest
from accountable import seed, stages, tables
from conftest import TODAY
from sqlalchemy import select


@pytest.fixture
def seeded(engine):
    seed.reset_and_seed(engine)
    return engine


def rows(engine, table) -> list[dict]:
    with engine.connect() as conn:
        return [dict(row) for row in conn.execute(select(table).order_by(table.c.id)).mappings()]


def test_counts(seeded):
    orgs = rows(seeded, tables.organizations)
    contacts = rows(seeded, tables.contacts)
    deals = rows(seeded, tables.deals)
    activities = rows(seeded, tables.activities)
    assert len(orgs) == 20
    assert len({o["industry"] for o in orgs}) == 8
    assert len(contacts) == 60
    assert {
        s: sum(c["status"] == s for c in contacts) for s in ("lead", "qualified", "customer")
    } == {
        "lead": 20,
        "qualified": 20,
        "customer": 20,
    }
    assert sum(c["organization_id"] is None for c in contacts) == 4
    assert len(deals) == 80
    assert sum(d["stage"] == "won" for d in deals) == 24
    assert sum(d["stage"] == "lost" for d in deals) == 11
    assert sum(d["stage"] in stages.OPEN and d["close_date"] is not None for d in deals) == 40
    assert sum(d["close_date"] is None for d in deals) == 5
    assert all(2_000 <= d["value"] <= 150_000 for d in deals)
    assert len(activities) == 250


def test_every_stage_and_status(seeded):
    deals = rows(seeded, tables.deals)
    contacts = rows(seeded, tables.contacts)
    assert {d["stage"] for d in deals} == set(stages.STAGES)
    assert {c["status"] for c in contacts} == {"lead", "qualified", "customer"}


def test_recent_closed_and_late_deals(seeded):
    deals = rows(seeded, tables.deals)
    recent = TODAY - timedelta(days=30)
    assert sum(d["stage"] == "won" and d["close_date"] >= recent for d in deals) >= 4
    assert sum(d["stage"] == "lost" and d["close_date"] >= recent for d in deals) >= 2
    late = [
        d
        for d in deals
        if d["stage"] in stages.OPEN and d["close_date"] and d["close_date"] < TODAY
    ]
    assert len(late) == 5


def test_follow_ups(seeded):
    activities = [a for a in rows(seeded, tables.activities) if a["follow_up_date"] is not None]
    overdue = [a for a in activities if not a["done"] and a["follow_up_date"] < TODAY]
    due_soon = [
        a
        for a in activities
        if not a["done"] and TODAY <= a["follow_up_date"] <= TODAY + timedelta(days=6)
    ]
    later = [
        a for a in activities if not a["done"] and a["follow_up_date"] > TODAY + timedelta(days=6)
    ]
    done = [a for a in activities if a["done"]]
    assert (len(overdue), len(due_soon), len(later), len(done)) == (8, 8, 10, 6)


def test_nothing_happens_in_the_future(seeded, fake_clock):
    assert all(a["occurred_at"] <= fake_clock.now() for a in rows(seeded, tables.activities))


def test_furthest_stage_matches_each_deals_history(seeded):
    activities = rows(seeded, tables.activities)
    for deal in rows(seeded, tables.deals):
        history = sorted(
            (a for a in activities if a["type"] == "stage_change" and a["deal_id"] == deal["id"]),
            key=lambda a: (a["occurred_at"], a["id"]),
        )
        reached = "new"
        current = "new"
        for entry in history:
            assert entry["from_stage"] == current
            assert entry["contact_id"] == deal["contact_id"]
            current = entry["to_stage"]
            reached = stages.furthest(reached, current)
        assert current == deal["stage"], deal["name"]
        assert reached == deal["furthest_stage"], deal["name"]


def test_won_deals_have_customer_contacts_and_links_hold(seeded):
    contacts = {c["id"]: c for c in rows(seeded, tables.contacts)}
    deals = {d["id"]: d for d in rows(seeded, tables.deals)}
    for deal in deals.values():
        if deal["stage"] == "won":
            assert contacts[deal["contact_id"]]["status"] == "customer"
        assert deal["organization_id"] == contacts[deal["contact_id"]]["organization_id"]
    for activity in rows(seeded, tables.activities):
        if activity["deal_id"] is not None:
            # On a contact, an activity can be tied only to a deal where they're the main contact.
            assert deals[activity["deal_id"]]["contact_id"] == activity["contact_id"]


def test_positions_are_a_clean_order_per_column(seeded):
    deals = rows(seeded, tables.deals)
    for stage in stages.STAGES:
        positions = sorted(d["position"] for d in deals if d["stage"] == stage)
        assert positions == list(range(len(positions)))


def test_two_seeds_give_the_same_records(engine):
    seed.reset_and_seed(engine)
    first = {t.name: rows(engine, t) for t in tables.metadata.sorted_tables}
    seed.reset_and_seed(engine)
    second = {t.name: rows(engine, t) for t in tables.metadata.sorted_tables}
    assert first == second


def test_made_up_contact_details(seeded):
    for contact in rows(seeded, tables.contacts):
        assert contact["email"].endswith(".test")
        assert contact["phone"] is None or contact["phone"].startswith("+1 555 01")


def test_sample_data_migration_added_and_last_changed_every_record(seeded):
    record_tables = (tables.organizations, tables.contacts, tables.deals, tables.activities)
    for table in record_tables:
        for row in rows(seeded, table):
            assert row["created_by"] == seed.SAMPLE_DATA_PERSON_ID, table.name
            assert row["updated_by"] == seed.SAMPLE_DATA_PERSON_ID, table.name
    stage_changes = [a for a in rows(seeded, tables.activities) if a["type"] == "stage_change"]
    assert stage_changes
    people = rows(seeded, tables.users)
    assert [(p["id"], p["name"], p["email"]) for p in people] == [
        (seed.SAMPLE_DATA_PERSON_ID, seed.SAMPLE_DATA_PERSON_NAME, None)
    ]


def test_the_seed_and_migration_0002_add_the_same_person(engine):
    """The migration adds the person to a new database; the seed adds it back after a reset."""
    with engine.connect() as conn:
        migrated = conn.execute(select(tables.users.c.id, tables.users.c.name)).all()
    assert migrated == [(seed.SAMPLE_DATA_PERSON_ID, seed.SAMPLE_DATA_PERSON_NAME)]
