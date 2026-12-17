from accountable.main import create_app
from fastapi.testclient import TestClient


def test_health_is_open_without_signing_in(engine):
    with TestClient(create_app()) as client:
        response = client.get("/api/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}
