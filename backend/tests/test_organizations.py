import pytest
from accountable import seed, tables
from accountable.auth.stand_in import TEAMMATES
from sqlalchemy import insert

# Everything here is done by the signed-in client, Alex Rivera. test_who_changed.py mixes people.
ALEX = {"id": TEAMMATES[0].id, "name": TEAMMATES[0].name}


def field_errors(response) -> dict:
    assert response.status_code == 422, response.text
    return {error["loc"][-1]: error["msg"] for error in response.json()["detail"]}


def test_create_trims_and_stores_empty_as_none(client):
    response = client.post(
        "/api/organizations",
        json={
            "name": "  Northwind Logistics  ",
            "website": "  ",
            "industry": " Logistics ",
            "notes": "",
        },
    )
    assert response.status_code == 201
    org = response.json()
    assert org["name"] == "Northwind Logistics"
    assert org["website"] is None
    assert org["industry"] == "Logistics"
    assert org["notes"] is None
    assert org["contact_count"] == 0 and org["deal_count"] == 0
    assert org["created_at"].endswith("Z")
    assert org["created_by"] == org["updated_by"] == ALEX


@pytest.mark.parametrize("name", ["", "   ", None])
def test_name_required(client, name):
    assert field_errors(client.post("/api/organizations", json={"name": name})) == {
        "name": "Enter a name"
    }


def test_length_limits(client):
    assert client.post("/api/organizations", json={"name": "x" * 200}).status_code == 201
    errors = field_errors(
        client.post(
            "/api/organizations",
            json={"name": "x" * 201, "industry": "y" * 101, "notes": "z" * 5001},
        )
    )
    assert errors == {
        "name": "Use 200 characters or fewer",
        "industry": "Use 100 characters or fewer",
        "notes": "Use 5,000 characters or fewer",
    }


def test_get_with_counts(client, make):
    org = make.org()
    make.contact(organization_id=org["id"])
    make.contact(organization_id=org["id"])
    make.deal(organization_id=org["id"])
    got = client.get(f"/api/organizations/{org['id']}").json()
    assert got["contact_count"] == 2
    assert got["deal_count"] == 1
    assert got["created_by"] == got["updated_by"] == ALEX
    listed = client.get("/api/organizations").json()["items"]
    assert all(item["created_by"] == item["updated_by"] == ALEX for item in listed)


def test_update_changes_only_sent_fields(client, make, fake_clock):
    org = make.org(name="Acme", industry="Retail", website="acme.test")
    fake_clock.advance(minutes=5)
    response = client.patch(
        f"/api/organizations/{org['id']}", json={"industry": "Software", "website": None}
    )
    assert response.status_code == 200
    updated = response.json()
    assert updated["name"] == "Acme"
    assert updated["industry"] == "Software"
    assert updated["website"] is None
    assert updated["updated_at"] > org["updated_at"]
    assert updated["created_by"] == updated["updated_by"] == ALEX
    assert field_errors(client.patch(f"/api/organizations/{org['id']}", json={"name": " "})) == {
        "name": "Enter a name"
    }


def test_404s(client):
    assert client.get("/api/organizations/999").status_code == 404
    assert client.patch("/api/organizations/999", json={"name": "x"}).status_code == 404
    assert client.delete("/api/organizations/999").status_code == 404
    assert client.get("/api/organizations/999").json() == {"detail": "Organization not found"}


def names(response) -> list[str]:
    assert response.status_code == 200, response.text
    return [item["name"] for item in response.json()["items"]]


def test_search_name_industry_website_ignoring_case(client, make):
    make.org(name="Northwind Logistics", industry="Logistics")
    make.org(name="Brightfold", website="https://ACME.example")
    make.org(name="Pinecrest", industry="Healthcare")
    assert names(client.get("/api/organizations", params={"q": "northWIND"})) == [
        "Northwind Logistics"
    ]
    assert names(client.get("/api/organizations", params={"q": "acme"})) == ["Brightfold"]
    assert names(client.get("/api/organizations", params={"q": "health"})) == ["Pinecrest"]
    assert names(client.get("/api/organizations", params={"q": "nothing like it"})) == []


def test_percent_and_underscore_are_plain_text(client, make):
    make.org(name="100% Organic")
    make.org(name="100 Main")
    make.org(name="snake_case Ltd")
    make.org(name="snakeXcase Ltd")
    assert names(client.get("/api/organizations", params={"q": "100%"})) == ["100% Organic"]
    assert names(client.get("/api/organizations", params={"q": "snake_case"})) == ["snake_case Ltd"]


@pytest.mark.parametrize("sort", ["name", "industry", "website", "contact_count", "deal_count"])
def test_every_sort_key_both_ways_with_empty_last(client, make, sort):
    a = make.org(name="alpha", industry="Software", website="a.test")
    b = make.org(name="Bravo", industry="education", website="b.test")
    make.org(name="charlie")  # no industry, no website
    for _ in range(2):
        make.contact(organization_id=a["id"])
    make.contact(organization_id=b["id"])
    for _ in range(3):
        make.deal(organization_id=b["id"])
    make.deal(organization_id=a["id"])
    # The deal factory makes an organization for each deal without one, so filter to these three.
    expected_asc = {
        "name": ["alpha", "Bravo", "charlie"],
        "industry": ["Bravo", "alpha", "charlie"],
        "website": ["alpha", "Bravo", "charlie"],
        "contact_count": ["charlie", "Bravo", "alpha"],
        "deal_count": ["charlie", "alpha", "Bravo"],
    }[sort]
    keep = {"alpha", "Bravo", "charlie"}
    asc = [
        n
        for n in names(
            client.get(
                "/api/organizations", params={"sort": sort, "order": "asc", "page_size": 100}
            )
        )
        if n in keep
    ]
    desc = [
        n
        for n in names(
            client.get(
                "/api/organizations", params={"sort": sort, "order": "desc", "page_size": 100}
            )
        )
        if n in keep
    ]
    assert asc == expected_asc
    if sort in ("industry", "website"):
        # Empty values go last both ways.
        assert desc == list(reversed(expected_asc[:2])) + [expected_asc[2]]
    else:
        assert desc == list(reversed(expected_asc))


def test_unknown_sort_is_rejected(client):
    assert client.get("/api/organizations", params={"sort": "notes"}).status_code == 422
    assert client.get("/api/organizations", params={"order": "up"}).status_code == 422
    assert client.get("/api/organizations", params={"page_size": 30}).status_code == 422
    assert client.get("/api/organizations", params={"page": 0}).status_code == 422


def test_paging_total_with_no_row_repeated_or_skipped(client, engine, fake_clock):
    # Inserted directly: 60 requests would take most of the test's second.
    now = fake_clock.now()
    with engine.begin() as conn:
        conn.execute(
            insert(tables.organizations),
            [
                {
                    "name": "Same name",
                    "industry": None if i % 3 else "Retail",
                    "created_at": now,
                    "updated_at": now,
                    **seed.BY_SAMPLE_DATA,
                }
                for i in range(60)
            ],
        )
    seen = []
    for page in (1, 2, 3):
        body = client.get(
            "/api/organizations", params={"sort": "industry", "page": page, "page_size": 25}
        ).json()
        assert body["total"] == 60
        assert body["page"] == page and body["page_size"] == 25
        seen += [item["id"] for item in body["items"]]
    assert len(seen) == 60
    assert len(set(seen)) == 60


def test_industries_in_use(client, make):
    make.org(industry="Software")
    make.org(industry="retail")
    make.org(industry="Software")
    make.org()
    assert client.get("/api/organizations/industries").json() == ["retail", "Software"]


def test_industries_list_each_spelling_once(client, make):
    # Grouped, not DISTINCT, so Postgres takes the query too (it was a 500 there).
    for industry in ("Software", "Retail", "retail", "Retail"):
        make.org(industry=industry)
    found = client.get("/api/organizations/industries").json()
    assert sorted(found[:2]) == ["Retail", "retail"]
    assert found[2:] == ["Software"]


def test_delete_keeps_contacts_and_deals_unlinked(client, make):
    org = make.org()
    contact = make.contact(organization_id=org["id"])
    deal = make.deal(organization_id=org["id"], contact_id=contact["id"])
    assert client.delete(f"/api/organizations/{org['id']}").status_code == 204
    assert client.get(f"/api/organizations/{org['id']}").status_code == 404
    contact_after = client.get(f"/api/contacts/{contact['id']}").json()
    deal_after = client.get(f"/api/deals/{deal['id']}").json()
    assert contact_after["organization_id"] is None
    assert deal_after["organization_id"] is None
    assert deal_after["contact_id"] == contact["id"]
