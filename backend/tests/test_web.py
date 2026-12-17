"""B9: the built frontend, served in Supabase mode (deployment.md, "Serving the built frontend")."""

import pytest
from accountable import web
from accountable.main import create_app
from accountable.settings import SUPABASE, Settings
from fastapi.testclient import TestClient

INDEX = "<!doctype html><title>Accountable</title>"
SCRIPT = "console.log('built')"
MADE_UP = Settings(
    mode=SUPABASE,
    database_url="postgresql://made-up:made-up@db.example.invalid:5432/postgres",
    supabase_url="https://example-ref.supabase.co",
    supabase_publishable_key="sb_publishable_made_up",
)


@pytest.fixture
def dist(tmp_path, monkeypatch):
    built = tmp_path / "dist"
    (built / "assets").mkdir(parents=True)
    (built / "index.html").write_text(INDEX)
    (built / "assets" / "index-3f9a1c.js").write_text(SCRIPT)
    (built / "favicon.svg").write_text("<svg/>")
    (tmp_path / "secret.txt").write_text("not part of the build")
    monkeypatch.setattr(web, "DIST", built)
    return built


@pytest.fixture
def site(dist) -> TestClient:
    """Made without starting it, so it never connects to the made-up database."""
    return TestClient(create_app(MADE_UP))


def test_a_hashed_file_is_served_as_it_is_and_cached_for_a_year(site):
    response = site.get("/assets/index-3f9a1c.js")
    assert response.status_code == 200
    assert response.text == SCRIPT
    assert response.headers["cache-control"] == "public, max-age=31536000, immutable"


@pytest.mark.parametrize("path", ["/", "/deals/12", "/contacts?q=maya", "/index.html"])
def test_the_apps_own_addresses_get_index_html_never_cached(site, path):
    response = site.get(path)
    assert response.status_code == 200
    assert response.text == INDEX
    assert response.headers["cache-control"] == "no-cache"


def test_a_file_without_a_hash_is_not_cached(site):
    response = site.get("/favicon.svg")
    assert response.text == "<svg/>"
    assert response.headers["cache-control"] == "no-cache"


def test_nothing_outside_the_build_is_served(site):
    response = site.get("/..%2Fsecret.txt")
    assert response.text == INDEX


@pytest.mark.parametrize("method", ["GET", "POST", "PATCH", "DELETE"])
@pytest.mark.parametrize("path", ["/api", "/api/no-such-thing", "/api/deals/12/nothing"])
def test_an_unknown_api_path_is_a_json_404_whatever_the_method(site, method, path):
    response = site.request(method, path)
    assert response.status_code == 404
    assert response.json() == {"detail": "Not Found"}


def test_a_known_api_path_with_the_wrong_method_is_still_a_405(site):
    assert site.post("/api/health").status_code == 405


def test_the_api_still_answers_first(site):
    assert site.get("/api/health").json() == {"status": "ok"}
    assert site.get("/api/auth/config").json()["mode"] == SUPABASE


def test_nothing_is_served_in_local_mode(dist, engine):
    with TestClient(create_app()) as local:
        assert local.get("/").status_code == 404
        assert local.get("/assets/index-3f9a1c.js").status_code == 404
