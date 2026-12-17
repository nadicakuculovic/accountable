from accountable.auth.stand_in import TEAMMATES

# Everything here is done by the signed-in client, Alex Rivera. test_who_changed.py mixes people.
ALEX = {"id": TEAMMATES[0].id, "name": TEAMMATES[0].name}


def column_ids(client, stage: str) -> list[int]:
    columns = {column["stage"]: column for column in client.get("/api/pipeline").json()["columns"]}
    return [card["id"] for card in columns[stage]["cards"]]


def move(client, deal_id: int, stage: str, before: int | None):
    return client.post(
        f"/api/deals/{deal_id}/move", json={"stage": stage, "before_deal_id": before}
    )


def entries(client, deal_id: int) -> list[dict]:
    return client.get("/api/activities", params={"deal_id": deal_id}).json()["items"]


def make_column(make, stage: str, count: int) -> list[dict]:
    """Deals in one column, listed top to bottom."""
    deals = [make.deal(stage=stage) for _ in range(count)]
    return list(reversed(deals))


def test_within_a_column_changes_only_the_order(client, make):
    a, b, c, d = make_column(make, "proposal", 4)
    client.patch(f"/api/deals/{a['id']}", json={"probability": 55})
    assert column_ids(client, "proposal") == [a["id"], b["id"], c["id"], d["id"]]

    response = move(client, a["id"], "proposal", d["id"])
    assert response.status_code == 200
    assert column_ids(client, "proposal") == [b["id"], c["id"], a["id"], d["id"]]
    assert response.json()["probability"] == 55
    assert response.json()["updated_by"] == ALEX
    assert entries(client, a["id"]) == []

    move(client, b["id"], "proposal", None)  # to the bottom
    assert column_ids(client, "proposal") == [c["id"], a["id"], d["id"], b["id"]]

    move(client, b["id"], "proposal", c["id"])  # to the top
    assert column_ids(client, "proposal") == [b["id"], c["id"], a["id"], d["id"]]


def test_across_columns_applies_every_stage_rule(client, make):
    contact = make.contact(status="lead")
    deal = make.deal(
        stage="negotiation", contact_id=contact["id"], probability=80, close_date="2027-01-01"
    )
    x, y = make_column(make, "won", 2)

    response = move(client, deal["id"], "won", y["id"])
    assert response.status_code == 200
    moved = response.json()
    assert moved["stage"] == "won"
    assert moved["probability"] == 100
    assert moved["close_date"] == "2026-12-11"
    assert moved["furthest_stage"] == "won"
    assert moved["new_customer"] == {"id": contact["id"], "name": contact["name"]}
    assert moved["created_by"] == moved["updated_by"] == ALEX
    assert column_ids(client, "won") == [x["id"], deal["id"], y["id"]]
    assert column_ids(client, "negotiation") == []
    [entry] = entries(client, deal["id"])
    assert entry["description"] == "Moved from Negotiation to Won"
    assert entry["contact_id"] == contact["id"]
    assert entry["created_by"] == entry["updated_by"] == ALEX


def test_into_an_empty_column(client, make):
    deal = make.deal(stage="new")
    assert move(client, deal["id"], "qualified", None).status_code == 200
    assert column_ids(client, "qualified") == [deal["id"]]
    assert client.get(f"/api/deals/{deal['id']}").json()["probability"] == 20


def test_before_a_deal_in_another_column_or_itself_is_rejected(client, make):
    a = make.deal(stage="new")
    b = make.deal(stage="proposal")
    for before in (b["id"], a["id"], 999):
        response = move(client, a["id"], "new", before)
        assert response.status_code == 422
        assert response.json()["detail"][0]["loc"][-1] == "before_deal_id"
    assert client.get(f"/api/deals/{a['id']}").json()["stage"] == "new"
    assert move(client, 999, "new", None).status_code == 404
    assert move(client, a["id"], "closed", None).status_code == 422


def test_order_survives_a_fresh_read(client, make):
    a, b, c = make_column(make, "qualified", 3)
    move(client, c["id"], "qualified", a["id"])
    first_read = column_ids(client, "qualified")
    assert first_read == [c["id"], a["id"], b["id"]]
    assert column_ids(client, "qualified") == first_read


def test_positions_include_closed_deals_off_the_board(client, make, fake_clock):
    from datetime import date

    old = make.deal(stage="won", close_date="2026-10-01")  # off the board
    recent = make.deal(stage="won")
    other = make.deal(stage="proposal")
    move(client, other["id"], "won", None)
    assert column_ids(client, "won") == [recent["id"], other["id"]]
    # The old deal still has a place in the column; moving its date back in shows it in order.
    client.patch(f"/api/deals/{old['id']}", json={"close_date": date(2026, 12, 1).isoformat()})
    assert column_ids(client, "won") == [recent["id"], old["id"], other["id"]]
