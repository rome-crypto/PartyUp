from fastapi.testclient import TestClient
from sqlalchemy.ext.asyncio import AsyncEngine

from app.core.config import settings
from app.main import app

client = TestClient(app)


def test_validation_errors_hide_password_and_request_body() -> None:
    with TestClient(app) as api:
        for route in ("register", "login"):
            payload = {"email": "test@example.org", "password": "tiny123"}
            response = api.post(f"/api/v1/auth/{route}", json=payload)
            assert response.status_code == 422
            assert payload["password"] not in response.text
            errors = response.json()["detail"]
            assert any(error["loc"] == ["body", "password"] for error in errors)
            assert all(error["type"] and error["msg"] for error in errors)


def test_root() -> None:
    with TestClient(app) as root_client:
        response = root_client.get("/")

    assert response.status_code == 200
    assert response.json()["message"] == "Welcome to PartyUp API"


def test_health() -> None:
    response = client.get("/api/v1/health")

    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_profile_cors() -> None:
    headers = {
        "Origin": settings.frontend_url,
        "Access-Control-Request-Method": "PUT",
        "Access-Control-Request-Headers": "authorization,content-type",
    }
    path = "/api/v1/profiles/me"
    with TestClient(app) as browser:
        allowed = browser.options(path, headers=headers)
        assert allowed.status_code == 200
        assert allowed.headers["Access-Control-Allow-Origin"] == settings.frontend_url
        assert "PUT" in allowed.headers["Access-Control-Allow-Methods"]
        assert allowed.headers["Access-Control-Allow-Headers"] == "authorization,content-type"

        denied = browser.options(path, headers={**headers, "Origin": "https://other.invalid"})
        assert denied.status_code == 400
        assert "Access-Control-Allow-Origin" not in denied.headers

        error = browser.get(path, headers={"Origin": settings.frontend_url})
        assert error.status_code == 401
        assert error.headers["Access-Control-Allow-Origin"] == settings.frontend_url


def test_openapi_login_and_limits() -> None:
    schema = app.openapi()
    paths = schema["paths"]
    login = paths["/api/v1/auth/login"]["post"]["responses"]
    assert "429" not in paths["/api/v1/health"]["get"]["responses"]
    assert login["429"]["headers"]["Retry-After"]["schema"]["type"] == "integer"
    assert "413" in login
    proof = login["403"]["content"]["application/json"]["schema"]
    assert proof["$ref"] == "#/components/schemas/ProofRequired"
    assert schema["components"]["schemas"]["ProofChallenge"]["properties"]["code"]["const"] == (
        "proof_required"
    )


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
