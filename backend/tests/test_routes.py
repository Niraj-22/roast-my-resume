from fastapi.testclient import TestClient

from main import app

client = TestClient(app)


def test_health():
    response = client.get("/api/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_share_route_serves_html():
    response = client.get("/r/test")
    assert response.status_code == 200
    assert response.headers["content-type"].startswith("text/html")
