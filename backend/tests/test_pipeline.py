def pipeline(client) -> dict:
    response = client.get("/api/pipeline")
    assert response.status_code == 200, response.text
    return response.json()


def test_six_columns_in_order(client):
    data = pipeline(client)
    assert [column["stage"] for column in data["columns"]] == [
        "new",
        "qualified",
        "proposal",
        "negotiation",
        "won",
        "lost",
    ]
    assert data["today"] == "2026-12-11"
    assert data["open"] == {"count": 0, "value": 0, "expected_revenue": 0}


def test_won_and_lost_show_the_last_30_days(client, make):
    thirty = make.deal(stage="won", close_date="2026-11-11")
    make.deal(stage="won", close_date="2026-11-10")  # 31 days ago
    lost_recent = make.deal(stage="lost", close_date="2026-12-01")
    make.deal(stage="lost", close_date="2026-10-01")
    columns = {column["stage"]: column for column in pipeline(client)["columns"]}
    assert [card["id"] for card in columns["won"]["cards"]] == [thirty["id"]]
    assert [card["id"] for card in columns["lost"]["cards"]] == [lost_recent["id"]]
    assert columns["won"]["count"] == 1


def test_column_totals_and_open_totals(client, make):
    make.deal(stage="new", value=10_000)  # 500
    make.deal(stage="new", value=1_010)  # 50.5
    make.deal(stage="proposal", value=2_025, probability=50)  # 1012.5
    make.deal(stage="won", value=30_000, close_date="2026-12-01")
    make.deal(stage="lost", value=7_000, close_date="2026-12-02")
    data = pipeline(client)
    columns = {column["stage"]: column for column in data["columns"]}
    assert (
        columns["new"]["count"],
        columns["new"]["value"],
        columns["new"]["expected_revenue"],
    ) == (2, 11_010, 551)
    assert (columns["proposal"]["count"], columns["proposal"]["expected_revenue"]) == (1, 1_013)
    assert (
        columns["won"]["count"],
        columns["won"]["value"],
        columns["won"]["expected_revenue"],
    ) == (1, 30_000, 30_000)
    assert (
        columns["lost"]["count"],
        columns["lost"]["value"],
        columns["lost"]["expected_revenue"],
    ) == (1, 7_000, 0)
    assert columns["qualified"] == {
        "stage": "qualified",
        "count": 0,
        "value": 0,
        "expected_revenue": 0,
        "cards": [],
    }
    assert data["open"] == {"count": 3, "value": 13_035, "expected_revenue": 1_563}


def test_cards_in_position_order_with_what_they_show(client, make):
    org = make.org(name="Kestrel Freight")
    first = make.deal(
        stage="qualified", organization_id=org["id"], value=18_000, close_date="2026-12-01"
    )
    second = make.deal(stage="qualified", organization_id=org["id"])
    columns = {column["stage"]: column for column in pipeline(client)["columns"]}
    cards = columns["qualified"]["cards"]
    assert [card["id"] for card in cards] == [second["id"], first["id"]]
    card = cards[1]
    assert card == {
        "id": first["id"],
        "name": first["name"],
        "organization_name": "Kestrel Freight",
        "stage": "qualified",
        "value": 18_000,
        "probability": 20,
        "close_date": "2026-12-01",
        "is_late": True,
    }
