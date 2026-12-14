from fastapi.testclient import TestClient
from sqlalchemy.ext.asyncio import AsyncEngine

from app.main import app

client = TestClient(app)


def test_root() -> None:
    with TestClient(app) as root_client:
        response = root_client.get("/")

    assert response.status_code == 200
    assert response.json()["message"] == "Welcome to PartyUp API"


def test_health() -> None:
    response = client.get("/api/v1/health")

    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_engine_pool_is_disposed_on_shutdown(monkeypatch) -> None:
    dispose_count = 0

    async def dispose(_: AsyncEngine) -> None:
        nonlocal dispose_count
        dispose_count += 1

    monkeypatch.setattr(AsyncEngine, "dispose", dispose)

    with TestClient(app):
        pass
    with TestClient(app):
        pass

    assert dispose_count == 2
