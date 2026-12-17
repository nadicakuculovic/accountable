import pytest
from accountable.auth.stand_in import TEAMMATES

# Everything here is done by the signed-in client, Alex Rivera. test_who_changed.py mixes people.
ALEX = {"id": TEAMMATES[0].id, "name": TEAMMATES[0].name}


def field_errors(response) -> dict:
    assert response.status_code == 422, response.text
    return {error["loc"][-1]: error["msg"] for error in response.json()["detail"]}


def names(response) -> list[str]:
    assert response.status_code == 200, response.text
    return [item["name"] for item in response.json()["items"]]


def test_new_contact_starts_as_lead(client):
    response = client.post(
        "/api/contacts", json={"name": " Maya Chen ", "email": "maya@example.com", "phone": ""}
    )
    assert response.status_code == 201
    contact = response.json()
    assert contact["name"] == "Maya Chen"
    assert contact["status"] == "lead"
    assert contact["phone"] is None
    assert contact["organization_id"] is None
    assert contact["created_by"] == contact["updated_by"] == ALEX


@pytest.mark.parametrize("email", ["maya", "maya@", "@example.com", "maya chen@example.com"])
def test_bad_email_rejected(client, email):
    errors = field_errors(client.post("/api/contacts", json={"name": "Maya", "email": email}))
    assert errors == {"email": "Enter a valid email address"}


def test_name_required_and_status_checked(client):
    assert field_errors(client.post("/api/contacts", json={"name": ""})) == {"name": "Enter a name"}
    assert client.post("/api/contacts", json={"name": "A", "status": "vip"}).status_code == 422


def test_organization_must_exist(client):
    errors = field_errors(client.post("/api/contacts", json={"name": "A", "organization_id": 999}))
    assert errors == {"organization_id": "Choose an organization that exists"}


def test_detail_includes_organization_and_counts(client, make):
    org = make.org(name="Northwind")
    contact = make.contact(organization_id=org["id"])
    make.deal(contact_id=contact["id"])
    make.deal(contact_id=contact["id"])
    make.activity(logged_on="contact", contact_id=contact["id"])
    deal = make.deal(contact_id=contact["id"])
    make.activity(
        logged_on="deal", deal_id=deal["id"]
    )  # linked to the contact, but logged on the deal
    detail = client.get(f"/api/contacts/{contact['id']}").json()
    assert detail["organization_name"] == "Northwind"
    assert detail["deal_count"] == 3
    assert detail["logged_activity_count"] == 1
    assert detail["created_by"] == detail["updated_by"] == ALEX
    listed = client.get("/api/contacts").json()["items"]
    assert all(item["created_by"] == item["updated_by"] == ALEX for item in listed)


def test_status_and_organization_filters(client, make):
    org = make.org()
    make.contact(name="Ann", status="lead", organization_id=org["id"])
    make.contact(name="Bea", status="qualified", organization_id=org["id"])
    make.contact(name="Cal", status="customer")
    make.contact(name="Dot", status="lead")
    assert names(client.get("/api/contacts", params={"status": "lead"})) == ["Ann", "Dot"]
    assert names(client.get("/api/contacts", params={"status": "customer"})) == ["Cal"]
    assert names(client.get("/api/contacts", params={"organization_id": org["id"]})) == [
        "Ann",
        "Bea",
    ]
    assert names(client.get("/api/contacts", params={"status": "lead", "q": "dot"})) == ["Dot"]
    assert names(client.get("/api/contacts", params={"status": "qualified", "q": "dot"})) == []
    assert len(names(client.get("/api/contacts", params={"status": ""}))) == 4
    assert client.get("/api/contacts", params={"status": "vip"}).status_code == 422


def test_search_covers_email_phone_job_title_and_organization(client, make):
    org = make.org(name="Harrow & Pike Logistics")
    make.contact(name="Maya Chen", email="maya@brightfold.test")
    make.contact(name="Tom Okafor", phone="+1 555 0199")
    make.contact(name="Grace Lindqvist", job_title="Head of Finance")
    make.contact(name="Elena Duarte", organization_id=org["id"])
    assert names(client.get("/api/contacts", params={"q": "BRIGHTFOLD"})) == ["Maya Chen"]
    assert names(client.get("/api/contacts", params={"q": "0199"})) == ["Tom Okafor"]
    assert names(client.get("/api/contacts", params={"q": "finance"})) == ["Grace Lindqvist"]
    assert names(client.get("/api/contacts", params={"q": "harrow"})) == ["Elena Duarte"]
    # Every word must match somewhere.
    assert names(client.get("/api/contacts", params={"q": "elena pike"})) == ["Elena Duarte"]
    assert names(client.get("/api/contacts", params={"q": "maya pike"})) == []


@pytest.mark.parametrize(
    "sort, expected",
    [
        ("name", ["Ann", "bob", "Cy"]),
        ("organization", ["bob", "Ann", "Cy"]),
        ("job_title", ["Cy", "Ann", "bob"]),
        ("email", ["Ann", "bob", "Cy"]),
        ("phone", ["bob", "Cy", "Ann"]),
        ("status", ["Cy", "bob", "Ann"]),
    ],
)
def test_sort_keys(client, make, sort, expected):
    zeta = make.org(name="Zeta")
    alpha = make.org(name="alpha")
    make.contact(
        name="Ann",
        organization_id=zeta["id"],
        job_title="Manager",
        email="a@x.test",
        status="customer",
    )
    make.contact(
        name="bob",
        organization_id=alpha["id"],
        job_title="owner",
        email="b@x.test",
        phone="1",
        status="qualified",
    )
    make.contact(name="Cy", job_title="Analyst", email="c@x.test", phone="2", status="lead")
    assert names(client.get("/api/contacts", params={"sort": sort})) == expected
    reversed_names = names(client.get("/api/contacts", params={"sort": sort, "order": "desc"}))
    if sort == "organization":
        assert reversed_names == ["Ann", "bob", "Cy"]  # Cy has no organization, so stays last
    elif sort == "phone":
        assert reversed_names == ["Cy", "bob", "Ann"]  # Ann has no phone, so stays last
    else:
        assert reversed_names == list(reversed(expected))


def test_update(client, make):
    contact = make.contact(name="Maya", status="lead")
    updated = client.patch(
        f"/api/contacts/{contact['id']}", json={"status": "qualified", "job_title": "CTO"}
    ).json()
    assert updated["status"] == "qualified"
    assert updated["job_title"] == "CTO"
    assert updated["name"] == "Maya"
    assert updated["created_by"] == updated["updated_by"] == ALEX
    assert field_errors(client.patch(f"/api/contacts/{contact['id']}", json={"email": "nope"})) == {
        "email": "Enter a valid email address"
    }


def test_delete_rules(client, make):
    contact = make.contact()
    deal = make.deal(contact_id=contact["id"])
    on_contact = make.activity(logged_on="contact", contact_id=contact["id"], deal_id=deal["id"])
    on_deal = make.activity(logged_on="deal", deal_id=deal["id"])
    assert on_deal["contact_id"] == contact["id"]

    assert client.delete(f"/api/contacts/{contact['id']}").status_code == 204
    assert client.get(f"/api/contacts/{contact['id']}").status_code == 404
    # The deal stays, without a main contact.
    assert client.get(f"/api/deals/{deal['id']}").json()["contact_id"] is None
    # Activities logged on the contact are gone; the one logged on the deal stays and loses the contact.
    timeline = client.get("/api/activities", params={"deal_id": deal["id"]}).json()["items"]
    assert [a["id"] for a in timeline] == [on_deal["id"]]
    assert timeline[0]["contact_id"] is None
    assert on_contact["id"] not in [a["id"] for a in timeline]


def test_404(client):
    assert client.get("/api/contacts/999").status_code == 404
    assert client.delete("/api/contacts/999").status_code == 404
