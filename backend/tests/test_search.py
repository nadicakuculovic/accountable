"""B8: the search in the top bar (search.md)."""

import pytest
from fastapi.testclient import TestClient

GROUPS = ("organizations", "contacts", "deals")


def search(client: TestClient, q: str) -> dict:
    response = client.get("/api/search", params={"q": q})
    assert response.status_code == 200, response.text
    return response.json()


def names(results: dict, group: str) -> list[str]:
    return [item["name"] for item in results[group]["items"]]


@pytest.fixture
def acme(make) -> dict:
    org = make.org(name="Acme Logistics", industry="Logistics")
    contact = make.contact(name="Acme Buyer", organization_id=org["id"])
    deal = make.deal(name="Acme renewal", organization_id=org["id"], stage="proposal")
    return {"organization": org, "contact": contact, "deal": deal}


@pytest.mark.parametrize("q", ["cme", "ACME", "acme", "  aCmE  "])
def test_part_of_a_name_in_any_case_finds_each_kind(client, acme, q):
    results = search(client, q)
    assert names(results, "organizations") == ["Acme Logistics"]
    assert names(results, "contacts") == ["Acme Buyer"]
    assert names(results, "deals") == ["Acme renewal"]


def test_each_match_has_its_details(client, acme, make):
    make.contact(name="Acme Temp")  # no organization
    results = search(client, "acme")
    assert results["organizations"]["items"] == [
        {"id": acme["organization"]["id"], "name": "Acme Logistics", "industry": "Logistics"}
    ]
    assert results["contacts"]["items"] == [
        {"id": acme["contact"]["id"], "name": "Acme Buyer", "organization_name": "Acme Logistics"},
        {
            "id": results["contacts"]["items"][1]["id"],
            "name": "Acme Temp",
            "organization_name": None,
        },
    ]
    assert results["deals"]["items"] == [
        {
            "id": acme["deal"]["id"],
            "name": "Acme renewal",
            "organization_name": "Acme Logistics",
            "stage": "proposal",
        }
    ]


def test_percent_and_underscore_are_plain_characters(client, make):
    for name in ("Up 50% fleet", "Up 50 fleet", "North_West", "Northwest"):
        make.org(name=name)
    assert names(search(client, "50%"), "organizations") == ["Up 50% fleet"]
    assert names(search(client, "h_w"), "organizations") == ["North_West"]
    assert names(search(client, "%"), "organizations") == ["Up 50% fleet"]
    assert names(search(client, "_"), "organizations") == ["North_West"]


def test_names_that_start_with_the_text_come_first_then_a_to_z_then_by_id(client, make):
    for name in ("Big Delta", "delta two", "Alpha Delta", "Delta", "Delta"):
        make.org(name=name)
    items = search(client, "delta")["organizations"]["items"]
    assert [item["name"] for item in items] == [
        "Delta",
        "Delta",
        "delta two",
        "Alpha Delta",
        "Big Delta",
    ]
    assert items[0]["id"] < items[1]["id"]


def test_up_to_five_a_group_with_the_full_totals(client, make):
    org = make.org(name="Harbor Group")
    for i in range(7):
        make.contact(name=f"Harbor contact {i}")
    for i in range(6):
        make.deal(name=f"Harbor deal {i}", organization_id=org["id"])
    results = search(client, "harbor")
    assert {group: results[group]["total"] for group in GROUPS} == {
        "organizations": 1,
        "contacts": 7,
        "deals": 6,
    }
    assert [len(results[group]["items"]) for group in GROUPS] == [1, 5, 5]
    assert names(results, "contacts") == [f"Harbor contact {i}" for i in range(5)]


@pytest.mark.parametrize("q", ["", "   "])
def test_an_empty_search_gives_three_empty_groups(client, acme, q):
    assert search(client, q) == {group: {"items": [], "total": 0} for group in GROUPS}


def test_no_match_gives_empty_groups(client, acme):
    assert search(client, "zzz") == {group: {"items": [], "total": 0} for group in GROUPS}


def test_signed_out_it_is_refused(client):
    response = TestClient(client.app).get("/api/search", params={"q": "acme"})
    assert (response.status_code, response.json()) == (401, {"detail": "Sign in to continue."})
