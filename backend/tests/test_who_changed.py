"""Who added and last changed each record (users.md, "Who added and changed each record")."""

from dataclasses import replace

import pytest
from accountable import tables
from accountable.auth.service import remember
from accountable.auth.stand_in import TEAMMATES, issue_token
from accountable.auth.tokens import Person
from fastapi.testclient import TestClient
from sqlalchemy import select

ALEX, JORDAN, PRIYA = ({"id": teammate.id, "name": teammate.name} for teammate in TEAMMATES)


def who(record: dict) -> tuple[dict, dict]:
    return record["created_by"], record["updated_by"]


def timeline(client: TestClient, **params) -> list[dict]:
    return client.get("/api/activities", params=params).json()["items"]


@pytest.fixture
def jordan(client_as) -> TestClient:
    return client_as(TEAMMATES[1].id)


@pytest.fixture
def priya(client_as) -> TestClient:
    return client_as(TEAMMATES[2].id)


@pytest.mark.parametrize(
    ("path", "edit"),
    [
        ("/api/organizations", {"industry": "Retail"}),
        ("/api/contacts", {"job_title": "CTO"}),
        ("/api/deals", {"value": 5}),
    ],
)
def test_adding_credits_both_and_an_edit_only_the_last_changer(
    client, make, jordan, fake_clock, path, edit
):
    add = {"/api/organizations": make.org, "/api/contacts": make.contact, "/api/deals": make.deal}
    record = add[path]()
    assert who(record) == (ALEX, ALEX)

    fake_clock.advance(minutes=5)
    edited = jordan.patch(f"{path}/{record['id']}", json=edit)
    assert edited.status_code == 200, edited.text
    assert who(edited.json()) == (ALEX, JORDAN)
    assert who(client.get(f"{path}/{record['id']}").json()) == (ALEX, JORDAN)
    # The tables' rows have the same shape as the single record.
    listed = {item["id"]: item for item in client.get(path).json()["items"]}
    assert who(listed[record["id"]]) == (ALEX, JORDAN)


def test_an_activity(make, jordan, fake_clock):
    contact = make.contact()
    activity = make.activity(contact_id=contact["id"])
    assert who(activity) == (ALEX, ALEX)

    fake_clock.advance(minutes=5)
    edited = jordan.patch(f"/api/activities/{activity['id']}", json={"description": "Called back"})
    assert who(edited.json()) == (ALEX, JORDAN)
    assert who(timeline(jordan, contact_id=contact["id"])[0]) == (ALEX, JORDAN)


def test_an_empty_edit_changes_nobody(make, jordan):
    org = make.org()
    assert who(jordan.patch(f"/api/organizations/{org['id']}", json={}).json()) == (ALEX, ALEX)


def move(client: TestClient, deal: dict, stage: str):
    return client.post(f"/api/deals/{deal['id']}/move", json={"stage": stage})


def patch_stage(client: TestClient, deal: dict, stage: str):
    return client.patch(f"/api/deals/{deal['id']}", json={"stage": stage})


@pytest.mark.parametrize("change_stage", [patch_stage, move], ids=["by patch", "by move"])
def test_a_stage_change_credits_the_mover_everywhere(client, make, jordan, change_stage):
    contact = make.contact(status="qualified")
    deal = make.deal(stage="negotiation", contact_id=contact["id"])

    response = change_stage(jordan, deal, "won")
    assert response.status_code == 200, response.text
    assert who(response.json()) == (ALEX, JORDAN)
    entry = timeline(client, deal_id=deal["id"])[0]
    assert entry["type"] == "stage_change"
    assert who(entry) == (JORDAN, JORDAN)
    became_customer = client.get(f"/api/contacts/{contact['id']}").json()
    assert became_customer["status"] == "customer"
    assert who(became_customer) == (ALEX, JORDAN)


def test_a_move_within_a_column_changes_nobody(client, make, jordan, fake_clock):
    first = make.deal(stage="proposal")
    second = make.deal(stage="proposal")
    fake_clock.advance(minutes=5)

    moved = jordan.post(
        f"/api/deals/{first['id']}/move",
        json={"stage": "proposal", "before_deal_id": second["id"]},
    ).json()
    assert who(moved) == (ALEX, ALEX)
    assert moved["updated_at"] == first["updated_at"]
    assert timeline(client, deal_id=first["id"]) == []


def test_a_deal_created_at_won_credits_its_adder_on_the_contact(make, client, jordan):
    contact = make.contact()
    deal = jordan.post(
        "/api/deals",
        json={
            "name": "Renewal",
            "organization_id": make.org()["id"],
            "contact_id": contact["id"],
            "stage": "won",
            "value": 100,
        },
    ).json()
    assert who(deal) == (JORDAN, JORDAN)
    assert who(client.get(f"/api/contacts/{contact['id']}").json()) == (ALEX, JORDAN)


def test_a_follow_up_done_and_not_done_credits_the_person(make, jordan, priya):
    contact = make.contact()
    activity = make.activity(contact_id=contact["id"], follow_up_date="2026-12-14")

    done = jordan.patch(f"/api/activities/{activity['id']}", json={"done": True}).json()
    assert done["done"] is True and who(done) == (ALEX, JORDAN)
    not_done = priya.patch(f"/api/activities/{activity['id']}", json={"done": False}).json()
    assert not_done["done"] is False and who(not_done) == (ALEX, PRIYA)


def test_a_delete_that_empties_a_link_changes_nobody(client, make, jordan, fake_clock):
    org = make.org()
    contact = make.contact(organization_id=org["id"])
    deal = make.deal(organization_id=org["id"], contact_id=contact["id"])
    fake_clock.advance(minutes=5)

    assert jordan.delete(f"/api/organizations/{org['id']}").status_code == 204
    after = client.get(f"/api/contacts/{contact['id']}").json()
    assert after["organization_id"] is None
    assert who(after) == (ALEX, ALEX) and after["updated_at"] == contact["updated_at"]

    assert jordan.delete(f"/api/contacts/{contact['id']}").status_code == 204
    after = client.get(f"/api/deals/{deal['id']}").json()
    assert after["organization_id"] is None and after["contact_id"] is None
    assert who(after) == (ALEX, ALEX) and after["updated_at"] == deal["updated_at"]


def test_a_new_name_shows_on_their_records_after_their_next_change(client, make):
    org = make.org()
    renamed, _ = issue_token(replace(TEAMMATES[0], name="Alex Rivera-Stone"))
    alex_renamed = TestClient(client.app, headers={"Authorization": f"Bearer {renamed}"})

    # Reading isn't a change, so the old name stays.
    assert alex_renamed.get("/api/me").json()["name"] == "Alex Rivera-Stone"
    assert who(client.get(f"/api/organizations/{org['id']}").json())[0] == ALEX

    alex_renamed.post("/api/contacts", json={"name": "Maya Chen"})
    new_name = {"id": ALEX["id"], "name": "Alex Rivera-Stone"}
    assert who(client.get(f"/api/organizations/{org['id']}").json()) == (new_name, new_name)


def test_a_change_saves_the_person(client, engine, jordan):
    jordan.post("/api/organizations", json={"name": "Northwind"})
    with engine.connect() as conn:
        row = conn.execute(select(tables.users).where(tables.users.c.id == JORDAN["id"])).one()
    assert (row.name, row.email) == ("Jordan Lee", TEAMMATES[1].email)


def test_the_person_is_saved_in_the_changes_own_transaction(engine, priya):
    response = priya.post("/api/contacts", json={"name": "Maya Chen", "organization_id": 999})
    assert response.status_code == 422
    with engine.connect() as conn:
        saved = conn.scalar(select(tables.users.c.id).where(tables.users.c.id == PRIYA["id"]))
    assert saved is None  # rolled back with the change


def test_remember_adds_once_then_saves_only_a_change(engine, fake_clock):
    person = Person(id="6f1c2b9e-1111-4222-8333-444455556666", name="Sam Ortiz", email="s@x.test")
    users = tables.users
    with engine.begin() as conn:
        remember(conn, person)
        added = conn.execute(select(users).where(users.c.id == person.id)).one()
        fake_clock.advance(minutes=5)
        remember(conn, person)
        unchanged = conn.execute(select(users).where(users.c.id == person.id)).one()
        fake_clock.advance(minutes=5)
        remember(conn, replace(person, name="Sam Ortiz-Reyes", email="sam@x.test"))
        changed = conn.execute(select(users).where(users.c.id == person.id)).one()
    assert unchanged == added
    assert (changed.name, changed.email) == ("Sam Ortiz-Reyes", "sam@x.test")
    assert changed.created_at == added.created_at and changed.updated_at > added.updated_at


def test_a_long_display_name_is_cut_to_fit(engine):
    person = Person(id="6f1c2b9e-1111-4222-8333-444455556666", name="x" * 400, email="s@x.test")
    with engine.begin() as conn:
        remember(conn, person)
        name = conn.scalar(select(tables.users.c.name).where(tables.users.c.id == person.id))
    assert name == "x" * 320
