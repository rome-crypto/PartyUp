from concurrent.futures import ThreadPoolExecutor
from threading import Barrier
from uuid import uuid4

from fastapi.testclient import TestClient
from sqlalchemy.dialects import postgresql

from app.main import app
from app.modules.abuse.services import _build_upsert_statement, _subject_hash


def _unique_test_ip(suffix: str) -> str:
    return f"2001:db8:{':'.join(suffix[index : index + 4] for index in range(0, 24, 4))}"


def test_rate_limit_subjects_are_hashed_and_scoped() -> None:
    email = f"player-{uuid4().hex}@example.test"

    email_hash = _subject_hash("auth-login-email", email)
    ip_hash = _subject_hash("auth-login-ip", email)

    assert email not in email_hash
    assert len(email_hash) == 64
    assert email_hash != ip_hash


def test_rate_limit_counter_uses_atomic_postgres_upsert() -> None:
    statement = _build_upsert_statement("test-scope", "a" * 64, 10, 60)
    sql = str(statement.compile(dialect=postgresql.dialect())).upper()

    assert "ON CONFLICT (SCOPE, SUBJECT_HASH) DO UPDATE" in sql
    assert "LEAST(" in sql
    assert "CLOCK_TIMESTAMP()" in sql


def test_login_rate_limit_is_shared_across_concurrent_requests() -> None:
    suffix = uuid4().hex
    client_ip = _unique_test_ip(suffix)
    barrier = Barrier(11)
    client = TestClient(app, client=(client_ip, 50000))
    client.__enter__()

    def attempt_login(index: int) -> object:
        barrier.wait(timeout=10)
        return client.post(
            "/api/v1/auth/login",
            json={
                "email": f"missing-{index}-{suffix}@example.test",
                "password": "correct-horse-battery-staple",
            },
        )

    try:
        with ThreadPoolExecutor(max_workers=11) as executor:
            responses = list(executor.map(attempt_login, range(11)))

        statuses = [response.status_code for response in responses]
        assert statuses.count(401) == 10
        assert statuses.count(429) == 1
        limited = next(response for response in responses if response.status_code == 429)
        assert int(limited.headers["Retry-After"]) > 0
    finally:
        client.__exit__(None, None, None)


def test_registration_rate_limit_rejects_excess_requests() -> None:
    suffix = uuid4().hex
    client_ip = _unique_test_ip(suffix)
    client = TestClient(app, client=(client_ip, 50001))
    client.__enter__()
    tokens: list[str] = []

    try:
        responses = [
            client.post(
                "/api/v1/auth/register",
                json={
                    "email": f"rate-limit-{index}-{suffix}@example.test",
                    "password": "correct-horse-battery-staple",
                },
            )
            for index in range(6)
        ]
        for response in responses[:5]:
            assert response.status_code == 201, response.text
            tokens.append(response.json()["access_token"])
        assert responses[5].status_code == 429
        assert int(responses[5].headers["Retry-After"]) > 0
    finally:
        for token in tokens:
            client.delete("/api/v1/accounts/me", headers={"Authorization": f"Bearer {token}"})
        client.__exit__(None, None, None)
