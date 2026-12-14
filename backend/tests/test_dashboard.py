from datetime import date, datetime

import pytest
from accountable.dashboard.service import month_starts


def dashboard(client) -> dict:
    response = client.get("/api/dashboard")
    assert response.status_code == 200, response.text
    return response.json()


def won(make, value: int, close_date: str, **fields) -> dict:
    return make.deal(stage="won", value=value, close_date=close_date, **fields)


def test_month_starts():
    starts = month_starts(date(2026, 12, 11))
    assert starts[0] == date(2026, 1, 1) and starts[-1] == date(2026, 12, 1) and len(starts) == 12
    starts = month_starts(date(2027, 1, 31))
    assert (
        starts[0] == date(2026, 2, 1)
        and starts[-2] == date(2026, 12, 1)
        and starts[-1] == date(2027, 1, 1)
    )


def test_this_month_last_month_and_monthly(client, make):
    won(make, 10_000, "2026-12-01")
    won(make, 5_000, "2026-12-11")
    won(make, 7_000, "2026-11-30")
    won(make, 3_000, "2026-11-01")
    won(make, 2_000, "2026-06-15")
    won(make, 9_999, "2025-12-31")  # before the window
    make.deal(stage="lost", value=50_000, close_date="2026-12-05")  # lost doesn't count
    make.deal(stage="negotiation", value=40_000, close_date="2026-12-05")  # open doesn't count

    data = dashboard(client)
    assert data["today"] == "2026-12-11"
    kpis = data["kpis"]
    assert kpis["revenue_won_this_month"] == 15_000
    assert kpis["deals_won_this_month"] == 2
    assert kpis["revenue_won_last_month"] == 10_000
    assert kpis["deals_won_last_month"] == 2

    monthly = data["monthly"]
    assert [m["month"] for m in monthly] == [f"2026-{month:02d}-01" for month in range(1, 13)]
    by_month = {m["month"]: (m["revenue_won"], m["deals_won"]) for m in monthly}
    assert by_month["2026-06-01"] == (2_000, 1)
    assert by_month["2026-11-01"] == (10_000, 2)
    assert by_month["2026-12-01"] == (15_000, 2)
    assert by_month["2026-01-01"] == (0, 0)  # empty months are listed
    assert sum(m["revenue_won"] for m in monthly) == 27_000


def test_across_a_year_boundary(client, make, fake_clock):
    won(make, 4_000, "2027-01-03")
    won(make, 6_000, "2026-12-31")
    won(make, 1_000, "2026-02-01")
    won(make, 8_000, "2026-01-31")  # before the window that starts Feb 1, 2026
    fake_clock.set_today(date(2027, 1, 15))
    data = dashboard(client)
    assert data["kpis"]["revenue_won_this_month"] == 4_000
    assert data["kpis"]["revenue_won_last_month"] == 6_000
    assert data["monthly"][0] == {"month": "2026-02-01", "revenue_won": 1_000, "deals_won": 1}
    assert data["monthly"][-1]["month"] == "2027-01-01"
    assert sum(m["revenue_won"] for m in data["monthly"]) == 11_000


def test_revenue_counts_by_close_month(client, make):
    deal = won(make, 12_000, "2026-12-02")
    assert dashboard(client)["kpis"]["revenue_won_this_month"] == 12_000
    client.patch(f"/api/deals/{deal['id']}", json={"close_date": "2026-11-20"})
    kpis = dashboard(client)["kpis"]
    assert kpis["revenue_won_this_month"] == 0
    assert kpis["revenue_won_last_month"] == 12_000


def test_funnel_by_furthest_stage(client, make, fake_clock):
    org = make.org()

    def deal(stage, value, path=()):
        created = make.deal(stage="new", value=value, organization_id=org["id"])
        for step in path:
            client.patch(f"/api/deals/{created['id']}", json={"stage": step})
        assert client.get(f"/api/deals/{created['id']}").json()["stage"] == stage
        return created

    deal("new", 1_000)
    deal("qualified", 2_000, ["qualified"])
    deal("negotiation", 3_000, ["qualified", "proposal", "negotiation"])
    deal("won", 4_000, ["proposal", "won"])  # skipped some stages
    deal("lost", 5_000, ["qualified", "proposal", "lost"])  # counts up to Proposal
    deal("proposal", 6_000, ["negotiation", "proposal"])  # went back: counts up to Negotiation

    # Created before the window (Jan 1, 2026, local): left out.
    real_now = fake_clock.now_value
    fake_clock.now_value = datetime(2025, 12, 20, 12, 0)
    make.deal(stage="won", value=99_000, organization_id=org["id"])
    fake_clock.now_value = real_now

    funnel = {row["stage"]: (row["value"], row["count"]) for row in dashboard(client)["funnel"]}
    assert list(funnel) == ["new", "qualified", "proposal", "negotiation", "won"]
    assert funnel["new"] == (21_000, 6)
    assert funnel["qualified"] == (20_000, 5)
    assert funnel["proposal"] == (18_000, 4)
    assert funnel["negotiation"] == (13_000, 3)
    assert funnel["won"] == (4_000, 1)


def test_open_by_stage_and_open_kpis(client, make):
    make.deal(stage="new", value=10_000)  # 5% -> 500
    make.deal(stage="new", value=1_010)  # 5% -> 50.5
    make.deal(stage="proposal", value=2_025, probability=50)  # 1012.5
    make.deal(stage="won", value=100_000, close_date="2026-12-01")
    make.deal(stage="lost", value=100_000, close_date="2026-12-01")
    data = dashboard(client)
    by_stage = {row["stage"]: row for row in data["open_by_stage"]}
    assert list(by_stage) == ["new", "qualified", "proposal", "negotiation"]
    assert by_stage["new"] == {
        "stage": "new",
        "value": 11_010,
        "expected_revenue": 551,
        "count": 2,
    }  # 550.5 rounds up
    assert by_stage["qualified"] == {
        "stage": "qualified",
        "value": 0,
        "expected_revenue": 0,
        "count": 0,
    }
    assert by_stage["proposal"]["expected_revenue"] == 1_013
    kpis = data["kpis"]
    assert kpis["open_value"] == 13_035
    assert kpis["open_count"] == 3
    assert kpis["expected_revenue"] == 1_563  # 550.5 + 1012.5 = 1563, rounded once


def follow_up(make, contact_id, follow_up_date, **fields):
    return make.activity(
        logged_on="contact", contact_id=contact_id, follow_up_date=follow_up_date, **fields
    )


def test_follow_up_windows_and_order(client, make):
    contact = make.contact()
    c = contact["id"]
    yesterday = follow_up(make, c, "2026-12-10", description="Yesterday")
    oldest = follow_up(make, c, "2026-11-01", description="Oldest")
    today = follow_up(make, c, "2026-12-11", description="Today")
    six_on = follow_up(make, c, "2026-12-17", description="Six days on")
    follow_up(make, c, "2026-12-18", description="Seven days on")
    three_on = follow_up(make, c, "2026-12-14", description="Three days on")
    done = follow_up(make, c, "2026-12-09", description="Done")
    client.patch(f"/api/activities/{done['id']}", json={"done": True})
    done_soon = follow_up(make, c, "2026-12-12", description="Done soon")
    client.patch(f"/api/activities/{done_soon['id']}", json={"done": True})
    make.activity(logged_on="contact", contact_id=c, description="No follow-up")

    follow_ups = dashboard(client)["follow_ups"]
    assert [a["id"] for a in follow_ups["overdue"]] == [oldest["id"], yesterday["id"]]
    assert [a["id"] for a in follow_ups["due_soon"]] == [today["id"], three_on["id"], six_on["id"]]
    assert follow_ups["due_soon"][0]["contact_name"] == contact["name"]


def test_recent_activity_ten_newest_none_in_the_future(client, make, fake_clock):
    contact = make.contact()
    for day in range(1, 13):
        make.activity(
            logged_on="contact",
            contact_id=contact["id"],
            description=f"Day {day}",
            occurred_at=f"2026-11-{day:02d}T12:00:00Z",
        )
    make.activity(
        logged_on="contact",
        contact_id=contact["id"],
        description="Future",
        occurred_at="2026-12-25T12:00:00Z",
    )
    deal = make.deal(stage="new", contact_id=contact["id"])
    client.patch(f"/api/deals/{deal['id']}", json={"stage": "qualified"})
    recent = dashboard(client)["recent_activity"]
    assert len(recent) == 10
    assert recent[0]["description"] == "Moved from New to Qualified"
    assert [a["description"] for a in recent[1:]] == [f"Day {day}" for day in range(12, 3, -1)]


def test_winning_a_deal_today_changes_this_months_figures(client, make):
    contact = make.contact()
    deal = make.deal(
        stage="negotiation", value=25_000, contact_id=contact["id"], close_date="2027-01-15"
    )
    before = dashboard(client)["kpis"]
    client.patch(f"/api/deals/{deal['id']}", json={"stage": "won"})
    after = dashboard(client)["kpis"]
    assert after["revenue_won_this_month"] == before["revenue_won_this_month"] + 25_000
    assert after["deals_won_this_month"] == before["deals_won_this_month"] + 1
    assert after["open_value"] == before["open_value"] - 25_000
    assert after["open_count"] == before["open_count"] - 1


@pytest.mark.parametrize("today", [date(2026, 3, 31), date(2026, 1, 1)])
def test_empty_database(client, fake_clock, today):
    fake_clock.set_today(today)
    data = dashboard(client)
    assert len(data["monthly"]) == 12
    assert all(m["revenue_won"] == 0 for m in data["monthly"])
    assert data["kpis"]["expected_revenue"] == 0
    assert data["follow_ups"] == {"overdue": [], "due_soon": []}
    assert data["recent_activity"] == []
