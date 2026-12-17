from datetime import date

import pytest
from accountable.auth.stand_in import TEAMMATES

# Everything here is done by the signed-in client, Alex Rivera. test_who_changed.py mixes people.
ALEX = {"id": TEAMMATES[0].id, "name": TEAMMATES[0].name}

# The rounding cases shared with boardState.test.ts (F10): value, probability, expected revenue.
ROUNDING_CASES = [
    (2025, 50, 1013),  # 1012.5 rounds up; Python's round() would give 1012
    (1, 50, 1),  # 0.5
    (50, 5, 3),  # 2.5
    (30, 5, 2),  # 1.5
    (333, 15, 50),  # 49.95
    (12500, 40, 5000),
    (0, 70, 0),
]


def field_errors(response) -> dict:
    assert response.status_code == 422, response.text
    return {error["loc"][-1]: error["msg"] for error in response.json()["detail"]}


def timeline(client, **params) -> list[dict]:
    return client.get("/api/activities", params=params).json()["items"]


def column_ids(client, stage: str) -> list[int]:
    columns = {column["stage"]: column for column in client.get("/api/pipeline").json()["columns"]}
    return [card["id"] for card in columns[stage]["cards"]]


def test_create_needs_name_organization_stage_value(client):
    errors = field_errors(client.post("/api/deals", json={"name": " "}))
    assert set(errors) == {"name", "organization_id", "stage", "value"}
    assert errors["name"] == "Enter a name"


def test_probability_starts_at_usual_or_keeps_given(make):
    assert make.deal(stage="proposal")["probability"] == 40
    assert make.deal(stage="qualified", probability=35)["probability"] == 35


@pytest.mark.parametrize(
    "value, ok",
    [
        (0, True),
        (1_000_000_000, True),
        (-1, False),
        (1_000_000_001, False),
        (12.5, False),
        ("100", False),
    ],
)
def test_value_range(client, make, value, ok):
    org = make.org()
    response = client.post(
        "/api/deals",
        json={"name": "D", "organization_id": org["id"], "stage": "new", "value": value},
    )
    if ok:
        assert response.status_code == 201
    else:
        assert field_errors(response) == {"value": "Enter a value from $0 to $1,000,000,000"}


def test_probability_range(client, make):
    org = make.org()
    body = {
        "name": "D",
        "organization_id": org["id"],
        "stage": "new",
        "value": 1,
        "probability": 101,
    }
    assert field_errors(client.post("/api/deals", json=body)) == {
        "probability": "Enter a probability from 0% to 100%"
    }


def test_new_deal_goes_to_the_top_of_its_column(client, make):
    first = make.deal(stage="proposal")
    second = make.deal(stage="proposal")
    assert second["position"] < first["position"]
    assert column_ids(client, "proposal") == [second["id"], first["id"]]


def test_created_at_won(client, make):
    contact = make.contact(status="lead")
    deal = make.deal(stage="won", contact_id=contact["id"])
    assert deal["close_date"] == "2026-12-11"
    assert deal["probability"] == 100
    assert deal["furthest_stage"] == "won"
    assert deal["new_customer"] == {"id": contact["id"], "name": contact["name"]}
    assert client.get(f"/api/contacts/{contact['id']}").json()["status"] == "customer"
    assert timeline(client, deal_id=deal["id"]) == []


def test_created_at_lost_keeps_a_given_close_date(make):
    deal = make.deal(stage="lost", close_date="2026-12-01")
    assert deal["close_date"] == "2026-12-01"
    assert deal["probability"] == 0
    assert deal["furthest_stage"] == "new"
    assert deal["new_customer"] is None


def test_stage_change_by_patch(client, make, fake_clock):
    contact = make.contact()
    deal = make.deal(
        stage="proposal", contact_id=contact["id"], probability=55, close_date="2027-01-20"
    )
    other = make.deal(stage="negotiation")
    fake_clock.advance(minutes=1)

    changed = client.patch(f"/api/deals/{deal['id']}", json={"stage": "negotiation"}).json()
    assert changed["stage"] == "negotiation"
    assert changed["probability"] == 70  # reset to the usual one
    assert changed["close_date"] == "2027-01-20"  # unchanged for an open stage
    assert changed["furthest_stage"] == "negotiation"
    assert changed["new_customer"] is None
    assert changed["created_by"] == changed["updated_by"] == ALEX
    assert column_ids(client, "negotiation") == [deal["id"], other["id"]]  # top of the new column

    entries = timeline(client, deal_id=deal["id"])
    assert len(entries) == 1
    entry = entries[0]
    assert entry["type"] == "stage_change"
    assert entry["description"] == "Moved from Proposal to Negotiation"
    assert entry["contact_id"] == contact["id"]
    assert entry["from_stage"] == "proposal" and entry["to_stage"] == "negotiation"
    assert entry["created_by"] == entry["updated_by"] == ALEX
    assert [e["id"] for e in timeline(client, contact_id=contact["id"])] == [entry["id"]]


def test_stage_change_keeps_a_probability_sent_with_it(client, make):
    deal = make.deal(stage="new")
    changed = client.patch(
        f"/api/deals/{deal['id']}", json={"stage": "proposal", "probability": 55}
    ).json()
    assert changed["probability"] == 55


def test_patch_without_a_stage_change_adds_no_entry(client, make):
    deal = make.deal(stage="proposal")
    client.patch(
        f"/api/deals/{deal['id']}", json={"stage": "proposal", "value": 5, "probability": 33}
    )
    after = client.get(f"/api/deals/{deal['id']}").json()
    assert after["probability"] == 33 and after["value"] == 5
    assert timeline(client, deal_id=deal["id"]) == []


def test_won_sets_close_date_and_makes_customer_once(client, make):
    contact = make.contact(status="qualified")
    deal = make.deal(stage="negotiation", contact_id=contact["id"], close_date="2027-02-01")
    won = client.patch(f"/api/deals/{deal['id']}", json={"stage": "won"}).json()
    assert won["close_date"] == "2026-12-11"
    assert won["probability"] == 100
    assert won["furthest_stage"] == "won"
    assert won["new_customer"] == {"id": contact["id"], "name": contact["name"]}
    customer = client.get(f"/api/contacts/{contact['id']}").json()
    assert customer["updated_by"] == ALEX
    # A second deal won with the same contact doesn't report it again.
    second = make.deal(stage="proposal", contact_id=contact["id"])
    assert (
        client.patch(f"/api/deals/{second['id']}", json={"stage": "won"}).json()["new_customer"]
        is None
    )


def test_won_or_lost_keeps_a_close_date_sent_with_it(client, make):
    deal = make.deal(stage="proposal")
    lost = client.patch(
        f"/api/deals/{deal['id']}", json={"stage": "lost", "close_date": "2026-12-03"}
    ).json()
    assert lost["close_date"] == "2026-12-03"
    assert lost["probability"] == 0
    assert lost["furthest_stage"] == "proposal"  # Lost never raises it


def test_leaving_won_keeps_close_date_and_customer(client, make):
    contact = make.contact()
    deal = make.deal(stage="negotiation", contact_id=contact["id"])
    client.patch(f"/api/deals/{deal['id']}", json={"stage": "won"})
    back = client.patch(f"/api/deals/{deal['id']}", json={"stage": "proposal"}).json()
    assert back["close_date"] == "2026-12-11"
    assert back["probability"] == 40
    assert back["furthest_stage"] == "won"
    assert client.get(f"/api/contacts/{contact['id']}").json()["status"] == "customer"


def test_entry_links_to_the_new_main_contact_in_the_same_patch(client, make):
    old_contact = make.contact()
    new_contact = make.contact()
    deal = make.deal(stage="new", contact_id=old_contact["id"])
    changed = client.patch(
        f"/api/deals/{deal['id']}", json={"stage": "won", "contact_id": new_contact["id"]}
    ).json()
    assert changed["new_customer"]["id"] == new_contact["id"]
    assert timeline(client, deal_id=deal["id"])[0]["contact_id"] == new_contact["id"]
    assert client.get(f"/api/contacts/{old_contact['id']}").json()["status"] == "lead"


def test_organization_cannot_be_cleared_but_empty_can_stay_empty(client, make):
    org = make.org()
    deal = make.deal(organization_id=org["id"])
    assert field_errors(
        client.patch(f"/api/deals/{deal['id']}", json={"organization_id": None})
    ) == {"organization_id": "Choose an organization"}
    client.delete(f"/api/organizations/{org['id']}")
    response = client.patch(
        f"/api/deals/{deal['id']}", json={"organization_id": None, "name": "Renamed"}
    )
    assert response.status_code == 200
    assert response.json()["organization_id"] is None
    assert response.json()["name"] == "Renamed"


def test_links_must_exist(client, make):
    deal = make.deal()
    assert field_errors(client.patch(f"/api/deals/{deal['id']}", json={"contact_id": 999})) == {
        "contact_id": "Choose a contact that exists"
    }


@pytest.mark.parametrize("value, probability, expected", ROUNDING_CASES)
def test_expected_revenue_rounds_half_up(client, make, value, probability, expected):
    deal = make.deal(stage="proposal", value=value, probability=probability)
    assert deal["expected_revenue"] == expected
    listed = client.get("/api/deals", params={"q": deal["name"]}).json()["items"]
    assert listed[0]["expected_revenue"] == expected


@pytest.mark.parametrize(
    "stage, close_date, late",
    [
        ("proposal", "2026-12-10", True),
        ("new", "2026-01-01", True),
        ("proposal", "2026-12-11", False),
        ("proposal", "2026-12-12", False),
        ("proposal", None, False),
        ("won", "2026-12-01", False),
        ("lost", "2026-11-01", False),
    ],
)
def test_is_late(client, make, stage, close_date, late):
    deal = make.deal(stage=stage, close_date=close_date)
    assert deal["is_late"] is late
    listed = client.get("/api/deals", params={"q": deal["name"]}).json()["items"]
    assert listed[0]["is_late"] is late


def test_sort_by_stage_follows_the_pipeline(client, make):
    org = make.org()
    for stage in ["lost", "won", "new", "negotiation", "qualified", "proposal"]:
        make.deal(name=f"{stage} deal", stage=stage, organization_id=org["id"])
    items = client.get("/api/deals", params={"sort": "stage", "organization_id": org["id"]}).json()[
        "items"
    ]
    assert [item["stage"] for item in items] == [
        "new",
        "qualified",
        "proposal",
        "negotiation",
        "won",
        "lost",
    ]
    items = client.get(
        "/api/deals", params={"sort": "stage", "order": "desc", "organization_id": org["id"]}
    ).json()["items"]
    assert [item["stage"] for item in items] == [
        "lost",
        "won",
        "negotiation",
        "proposal",
        "qualified",
        "new",
    ]


@pytest.mark.parametrize(
    "sort",
    ["name", "organization", "contact", "value", "probability", "expected_revenue", "close_date"],
)
def test_other_sort_keys(client, make, sort):
    a_org, b_org = make.org(name="Alpha"), make.org(name="bravo")
    a_contact, b_contact = make.contact(name="Ann"), make.contact(name="bob")
    make.deal(
        name="a deal",
        organization_id=a_org["id"],
        contact_id=a_contact["id"],
        value=100,
        probability=10,
        close_date="2027-01-01",
    )
    make.deal(
        name="B deal",
        organization_id=b_org["id"],
        contact_id=b_contact["id"],
        value=200,
        probability=20,
        close_date="2027-02-01",
    )
    items = client.get("/api/deals", params={"sort": sort}).json()["items"]
    assert [item["name"] for item in items] == ["a deal", "B deal"]
    items = client.get("/api/deals", params={"sort": sort, "order": "desc"}).json()["items"]
    assert [item["name"] for item in items] == ["B deal", "a deal"]


def test_search_by_organization_and_contact_name(client, make):
    org = make.org(name="Harrow & Pike")
    contact = make.contact(name="Maya Chen")
    make.deal(name="Fleet rollout", organization_id=org["id"])
    make.deal(name="Kiosks", contact_id=contact["id"])
    make.deal(name="Other")
    assert [
        d["name"] for d in client.get("/api/deals", params={"q": "harrow"}).json()["items"]
    ] == ["Fleet rollout"]
    assert [d["name"] for d in client.get("/api/deals", params={"q": "maya"}).json()["items"]] == [
        "Kiosks"
    ]
    assert [d["name"] for d in client.get("/api/deals", params={"q": "FLEET"}).json()["items"]] == [
        "Fleet rollout"
    ]


def test_list_includes_names_and_filters(client, make):
    org = make.org(name="Northwind")
    contact = make.contact(name="Maya")
    deal = make.deal(organization_id=org["id"], contact_id=contact["id"])
    make.deal()
    items = client.get("/api/deals", params={"contact_id": contact["id"]}).json()["items"]
    assert [item["id"] for item in items] == [deal["id"]]
    assert items[0]["organization_name"] == "Northwind"
    assert items[0]["contact_name"] == "Maya"
    assert [
        i["id"]
        for i in client.get("/api/deals", params={"organization_id": org["id"]}).json()["items"]
    ] == [deal["id"]]


def test_detail_counts_logged_activities(client, make):
    contact = make.contact()
    deal = make.deal(contact_id=contact["id"], stage="new")
    make.activity(logged_on="deal", deal_id=deal["id"])
    client.patch(f"/api/deals/{deal['id']}", json={"stage": "qualified"})
    make.activity(logged_on="contact", contact_id=contact["id"], deal_id=deal["id"])
    assert client.get(f"/api/deals/{deal['id']}").json()["logged_activity_count"] == 2


def test_delete(client, make):
    contact = make.contact()
    deal = make.deal(contact_id=contact["id"], stage="new")
    make.activity(logged_on="deal", deal_id=deal["id"])
    client.patch(f"/api/deals/{deal['id']}", json={"stage": "qualified"})
    tied = make.activity(logged_on="contact", contact_id=contact["id"], deal_id=deal["id"])
    assert client.delete(f"/api/deals/{deal['id']}").status_code == 204
    assert client.get(f"/api/deals/{deal['id']}").status_code == 404
    remaining = timeline(client, contact_id=contact["id"])
    assert [a["id"] for a in remaining] == [tied["id"]]
    assert remaining[0]["deal_id"] is None
    assert client.delete(f"/api/deals/{deal['id']}").status_code == 404


def test_dates_round_trip(make):
    assert make.deal(close_date="2027-03-12")["close_date"] == date(2027, 3, 12).isoformat()
