from datetime import timedelta

import pytest
from accountable import seed, tables
from accountable.auth.stand_in import TEAMMATES
from sqlalchemy import insert

# Everything here is done by the signed-in client, Alex Rivera. test_who_changed.py mixes people.
ALEX = {"id": TEAMMATES[0].id, "name": TEAMMATES[0].name}


def field_errors(response) -> dict:
    assert response.status_code == 422, response.text
    return {error["loc"][-1]: error["msg"] for error in response.json()["detail"]}


def timeline(client, **params) -> list[dict]:
    response = client.get("/api/activities", params=params)
    assert response.status_code == 200, response.text
    return response.json()["items"]


def ids(items) -> list[int]:
    return [item["id"] for item in items]


def test_log_on_a_contact(client, make):
    contact = make.contact()
    response = client.post(
        "/api/activities",
        json={
            "logged_on": "contact",
            "contact_id": contact["id"],
            "type": "call",
            "description": "  Went through pricing  ",
            "occurred_at": "2026-12-10T15:30:00Z",
            "follow_up_date": "2026-12-14",
        },
    )
    assert response.status_code == 201
    activity = response.json()
    assert activity["description"] == "Went through pricing"
    assert activity["occurred_at"] == "2026-12-10T15:30:00Z"
    assert activity["follow_up_date"] == "2026-12-14"
    assert activity["done"] is False
    assert activity["deal_id"] is None
    assert activity["contact_name"] == contact["name"]
    assert activity["created_by"] == activity["updated_by"] == ALEX
    [entry] = timeline(client, contact_id=contact["id"])
    assert entry["id"] == activity["id"]
    assert entry["created_by"] == entry["updated_by"] == ALEX


def test_occurred_at_defaults_to_now(make):
    activity = make.activity(logged_on="contact", contact_id=make.contact()["id"])
    assert activity["occurred_at"].startswith("2026-12-1")
    assert activity["occurred_at"] == activity["created_at"]


def test_tied_to_one_of_their_deals_only(client, make):
    contact = make.contact()
    their_deal = make.deal(contact_id=contact["id"])
    other_deal = make.deal(contact_id=make.contact()["id"])
    tied = make.activity(logged_on="contact", contact_id=contact["id"], deal_id=their_deal["id"])
    assert tied["deal_name"] == their_deal["name"]
    assert ids(timeline(client, deal_id=their_deal["id"])) == [tied["id"]]
    assert ids(timeline(client, contact_id=contact["id"])) == [tied["id"]]
    body = {
        "logged_on": "contact",
        "contact_id": contact["id"],
        "deal_id": other_deal["id"],
        "type": "note",
        "description": "x",
    }
    assert field_errors(client.post("/api/activities", json=body)) == {
        "deal_id": "Choose one of this contact's deals"
    }


def test_log_on_a_deal_copies_its_main_contact(client, make):
    first = make.contact()
    second = make.contact()
    deal = make.deal(contact_id=first["id"])
    early = make.activity(
        logged_on="deal", deal_id=deal["id"], contact_id=second["id"]
    )  # contact_id is ignored
    assert early["contact_id"] == first["id"]
    client.patch(f"/api/deals/{deal['id']}", json={"contact_id": second["id"]})
    late = make.activity(logged_on="deal", deal_id=deal["id"])
    assert late["contact_id"] == second["id"]
    # The earlier activity stays with the earlier contact.
    assert ids(timeline(client, contact_id=first["id"])) == [early["id"]]
    assert ids(timeline(client, contact_id=second["id"])) == [late["id"]]


def test_log_on_a_deal_without_a_main_contact(make):
    deal = make.deal()
    assert make.activity(logged_on="deal", deal_id=deal["id"])["contact_id"] is None


def test_contact_timeline_includes_deal_activities_and_stage_changes(client, make, fake_clock):
    contact = make.contact()
    deal = make.deal(contact_id=contact["id"], stage="new")
    own = make.activity(logged_on="contact", contact_id=contact["id"])
    fake_clock.advance(minutes=1)
    on_deal = make.activity(logged_on="deal", deal_id=deal["id"])
    fake_clock.advance(minutes=1)
    client.patch(f"/api/deals/{deal['id']}", json={"stage": "qualified"})
    items = timeline(client, contact_id=contact["id"])
    assert [item["type"] for item in items] == ["stage_change", "note", "note"]
    assert ids(items)[1:] == [on_deal["id"], own["id"]]


def test_newest_first_with_ties_newest_created_first(client, make, fake_clock):
    contact = make.contact()
    base = {"logged_on": "contact", "contact_id": contact["id"]}
    old = make.activity(**base, occurred_at="2026-12-01T09:00:00Z")
    tie_a = make.activity(**base, occurred_at="2026-12-05T09:00:00Z")
    fake_clock.advance(seconds=1)
    tie_b = make.activity(**base, occurred_at="2026-12-05T09:00:00Z")
    new = make.activity(**base, occurred_at="2026-12-09T09:00:00Z")
    assert ids(timeline(client, contact_id=contact["id"])) == [
        new["id"],
        tie_b["id"],
        tie_a["id"],
        old["id"],
    ]


def test_fifty_a_page(client, make, engine, fake_clock):
    contact = make.contact()
    # Inserted directly: 55 requests would take most of the test's second.
    now = fake_clock.now()
    with engine.begin() as conn:
        conn.execute(
            insert(tables.activities),
            [
                {
                    "type": "note",
                    "description": f"Note {index}",
                    "occurred_at": now + timedelta(seconds=index),
                    "logged_on": "contact",
                    "contact_id": contact["id"],
                    "done": False,
                    "created_at": now,
                    "updated_at": now,
                    **seed.BY_SAMPLE_DATA,
                }
                for index in range(55)
            ],
        )
    first = client.get("/api/activities", params={"contact_id": contact["id"]}).json()
    second = client.get("/api/activities", params={"contact_id": contact["id"], "page": 2}).json()
    assert first["total"] == 55 and first["page_size"] == 50
    assert len(first["items"]) == 50 and len(second["items"]) == 5
    assert not set(ids(first["items"])) & set(ids(second["items"]))


def test_timeline_needs_one_record(client):
    assert client.get("/api/activities").status_code == 422
    assert client.get("/api/activities", params={"contact_id": 1, "deal_id": 1}).status_code == 422


def test_edit_keeps_the_record_it_was_logged_on(client, make):
    contact = make.contact()
    deal = make.deal(contact_id=contact["id"])
    on_contact = make.activity(logged_on="contact", contact_id=contact["id"])
    edited = client.patch(
        f"/api/activities/{on_contact['id']}",
        json={
            "type": "email",
            "description": "Sent the quote",
            "deal_id": deal["id"],
            "follow_up_date": "2026-12-20",
        },
    ).json()
    assert edited["type"] == "email"
    assert edited["description"] == "Sent the quote"
    assert edited["deal_id"] == deal["id"]
    assert edited["logged_on"] == "contact"
    assert edited["contact_id"] == contact["id"]
    untied = client.patch(f"/api/activities/{on_contact['id']}", json={"deal_id": None}).json()
    assert untied["deal_id"] is None

    on_deal = make.activity(logged_on="deal", deal_id=deal["id"])
    other = make.deal(contact_id=contact["id"])
    assert field_errors(
        client.patch(f"/api/activities/{on_deal['id']}", json={"deal_id": other["id"]})
    )["deal_id"]
    assert (
        client.patch(f"/api/activities/{on_deal['id']}", json={"deal_id": deal["id"]}).status_code
        == 200
    )


def test_stage_entries_cannot_be_edited_or_deleted(client, make):
    deal = make.deal(stage="new")
    client.patch(f"/api/deals/{deal['id']}", json={"stage": "proposal"})
    [entry] = timeline(client, deal_id=deal["id"])
    assert (
        client.patch(f"/api/activities/{entry['id']}", json={"description": "x"}).status_code == 409
    )
    assert client.patch(f"/api/activities/{entry['id']}", json={"done": True}).status_code == 409
    response = client.delete(f"/api/activities/{entry['id']}")
    assert response.status_code == 409
    assert response.json() == {"detail": "Stage-change entries can't be edited or deleted"}


def test_done_and_not_done(client, make):
    activity = make.activity(
        logged_on="contact", contact_id=make.contact()["id"], follow_up_date="2026-12-12"
    )
    done = client.patch(f"/api/activities/{activity['id']}", json={"done": True}).json()
    assert done["done"] is True
    assert done["updated_by"] == ALEX
    assert (
        client.patch(f"/api/activities/{activity['id']}", json={"done": False}).json()["done"]
        is False
    )


def test_delete(client, make):
    contact = make.contact()
    activity = make.activity(logged_on="contact", contact_id=contact["id"])
    assert client.delete(f"/api/activities/{activity['id']}").status_code == 204
    assert timeline(client, contact_id=contact["id"]) == []
    assert client.delete(f"/api/activities/{activity['id']}").status_code == 404


@pytest.mark.parametrize(
    "change, field",
    [
        ({"description": "  "}, "description"),
        ({"type": "meeting"}, "type"),
        ({"type": "stage_change"}, "type"),
    ],
)
def test_required_description_and_type(client, make, change, field):
    contact = make.contact()
    body = {
        "logged_on": "contact",
        "contact_id": contact["id"],
        "type": "note",
        "description": "x",
        **change,
    }
    assert field in field_errors(client.post("/api/activities", json=body))


def test_description_message(client, make):
    body = {
        "logged_on": "contact",
        "contact_id": make.contact()["id"],
        "type": "note",
        "description": "",
    }
    assert field_errors(client.post("/api/activities", json=body)) == {
        "description": "Enter a description"
    }


def test_logged_on_record_must_exist(client):
    assert field_errors(
        client.post(
            "/api/activities",
            json={"logged_on": "contact", "contact_id": 9, "type": "note", "description": "x"},
        )
    ) == {"contact_id": "Choose a contact"}
    assert field_errors(
        client.post(
            "/api/activities",
            json={"logged_on": "deal", "deal_id": 9, "type": "note", "description": "x"},
        )
    ) == {"deal_id": "Choose a deal"}
