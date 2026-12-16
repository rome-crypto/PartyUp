import hashlib
import multiprocessing
from concurrent.futures import ProcessPoolExecutor, ThreadPoolExecutor
from datetime import UTC, datetime, timedelta
from itertools import count
from threading import Barrier
from uuid import uuid4

import pytest
from fastapi import HTTPException
from fastapi.testclient import TestClient
from sqlalchemy import func, select

from app.core.config import settings
from app.db.session import SessionFactory, engine
from app.main import app
from app.modules.abuse.challenge import LIFETIME, Proof, require_proof
from app.modules.abuse.models import RateLimitCounter
from app.modules.abuse.services import _subject_hash, check_window, cleanup_expired, lock_counter


def _unique_test_ip(suffix: str) -> str:
    return f"2001:db8:{':'.join(suffix[index : index + 4] for index in range(0, 24, 4))}"


def test_rate_limit_subjects_are_hashed_and_scoped() -> None:
    email = f"player-{uuid4().hex}@example.test"

    email_hash = _subject_hash("auth-login-email", email)
    ip_hash = _subject_hash("auth-login-ip", email)

    assert email not in email_hash
    assert len(email_hash) == 64
    assert email_hash != ip_hash


def test_window_crosses_minute_and_expires_at_exact_boundary() -> None:
    now = datetime(2026, 12, 14, 12, 1, 0, tzinfo=UTC)
    window = timedelta(minutes=1)
    first = now - timedelta(seconds=2, milliseconds=500)
    counter = RateLimitCounter(scope="test", attempts=[now - window, first, now])
    with pytest.raises(HTTPException) as error:
        check_window(counter, now, window, 2)
    assert error.value.headers["Retry-After"] == "58"
    check_window(counter, first + window, window, 2)
    assert counter.attempts == [now]


async def test_cleanup_removes_only_expired_counters() -> None:
    try:
        async with SessionFactory() as session:
            stale = await lock_counter(session, "test", uuid4().hex)
            active = await lock_counter(session, "test", uuid4().hex)
            now = await session.scalar(select(func.clock_timestamp()))
            active.expires_at = now + timedelta(hours=1)
            await session.flush()
            await cleanup_expired(session)
            assert stale not in session
            assert active in session
    finally:
        await engine.dispose()


def _request_from_worker(ip: str, barrier) -> int:
    settings.limits.ip = 1
    with TestClient(app, client=(ip, 50000)) as client:
        barrier.wait(timeout=20)
        return client.get("/").status_code


def test_ip_limit_shared_between_processes() -> None:
    ip = _unique_test_ip(uuid4().hex)
    context = multiprocessing.get_context("spawn")
    with (
        context.Manager() as manager,
        ProcessPoolExecutor(max_workers=2, mp_context=context) as pool,
    ):
        barrier = manager.Barrier(2)
        assert sorted(pool.map(_request_from_worker, [ip, ip], [barrier, barrier])) == [200, 429]


def test_global_ip_excludes_health_and_bounds_streaming_body(monkeypatch) -> None:
    monkeypatch.setattr(settings.limits, "ip", 2)
    monkeypatch.setattr(settings, "max_body_bytes", 10)
    with TestClient(app, client=(_unique_test_ip(uuid4().hex), 50000)) as client:
        assert client.get("/api/v1/health").status_code == 200
        assert (
            client.post("/api/v1/auth/login", content=iter([b"a" * 6, b"b" * 5])).status_code == 413
        )
        client.headers["Origin"] = settings.frontend_url
        preflight = client.options("/", headers={"Access-Control-Request-Method": "GET"})
        assert preflight.status_code == 200
        response = client.get("/api/v1/discovery", headers={"X-Forwarded-For": "192.0.2.1"})
        assert response.headers["Access-Control-Expose-Headers"] == "Retry-After"
        assert response.status_code == 429
        assert 0 < int(response.headers["Retry-After"]) <= 60
        assert client.get("/api/v1/health").status_code == 200


def test_operation_budgets_and_shared_account_limit(monkeypatch) -> None:
    for name in ("search", "blocks", "profile"):
        monkeypatch.setattr(settings.limits, name, 1)
    monkeypatch.setattr(settings.limits, "account", 6)
    with TestClient(app, client=(_unique_test_ip(uuid4().hex), 50000)) as client:
        payload = {
            "email": f"{uuid4().hex}@example.test",
            "password": "valid-password-123",
            "birth_date": "2000-01-01",
            "terms_version": "1.0",
            "terms_accepted": True,
        }
        token = client.post("/api/v1/auth/register", json=payload).json()["access_token"]
        client.headers["Authorization"] = f"Bearer {token}"
        try:
            url = "/api/v1/profiles/me"
            profile = {"nickname": "test", "steam_id": uuid4().hex}
            assert client.post(url, json=profile).status_code == 201
            assert client.put(url, json={"nickname": "new"}).status_code == 429
            assert client.get("/api/v1/discovery").status_code == 200
            assert client.get("/api/v1/discovery").status_code == 429
            block = f"/api/v1/blocks/{uuid4()}"
            assert client.put(block).status_code == 404
            assert client.delete(block).status_code == 429
            assert client.get("/api/v1/accounts/me").status_code == 429
        finally:
            monkeypatch.setattr(settings.limits, "account", 300)
            password = {"password": payload["password"]}
            assert client.request("DELETE", "/api/v1/accounts/me", json=password).status_code == 204


def _solve(detail: dict) -> dict:
    for nonce in count():
        digest = hashlib.sha256(f"{detail['challenge']}:{nonce}".encode()).digest()
        if int.from_bytes(digest, "big") < 1 << (256 - detail["bits"]):
            return {"challenge": detail["challenge"], "expires": detail["expires"], "nonce": nonce}


def test_proof_expires_and_is_bound_to_login_pair() -> None:
    now = datetime.now(UTC)
    with pytest.raises(HTTPException) as error:
        require_proof(None, "first", now, now, 0)
    proof = Proof(**_solve(error.value.detail))
    require_proof(proof, "first", now, now, 0)
    with pytest.raises(HTTPException):
        require_proof(proof, "second", now, now, 0)
    with pytest.raises(HTTPException):
        require_proof(proof, "first", now, now + timedelta(seconds=LIFETIME), 0)


def test_unknown_email_also_gets_challenge(monkeypatch) -> None:
    monkeypatch.setattr(settings.limits, "challenge", 1)
    with TestClient(app, client=(_unique_test_ip(uuid4().hex), 50000)) as client:
        bad = {"email": f"{uuid4().hex}@example.test", "password": "wrong-password"}
        login = "/api/v1/auth/login"
        assert client.post(login, json=bad).json()["detail"] == "Invalid email or password"
        response = client.post(login, json=bad)
        assert response.status_code == 403
        assert response.json()["detail"]["code"] == "proof_required"


def test_login_risk_across_ips_and_reset_after_success(caplog) -> None:
    email = f"{uuid4().hex}@example.test"
    good = {"email": email, "password": "valid-password-123"}
    bad = {"email": email.upper(), "password": "wrong-password"}
    login = "/api/v1/auth/login"
    for index in range(2):
        with TestClient(app, client=(_unique_test_ip(uuid4().hex), 50000)) as client:
            if index == 0:
                registration = {
                    **good,
                    "birth_date": "2000-01-01",
                    "terms_version": "1.0",
                    "terms_accepted": True,
                }
                assert client.post("/api/v1/auth/register", json=registration).status_code == 201
            for _ in range(5):
                assert client.post(login, json=bad).status_code == 401
            limited = client.post(login, json=good)
            assert limited.status_code == 429
            assert 840 < int(limited.headers["Retry-After"]) <= 900
    with TestClient(app, client=(_unique_test_ip(uuid4().hex), 50000)) as client:
        challenge = client.post(login, json=good)
        assert challenge.status_code == 403
        first = challenge.json()["detail"]
        proof = _solve(first)
        assert client.post(login, json={**bad, "proof": proof}).status_code == 401
        replay = client.post(login, json={**good, "proof": proof})
        assert replay.status_code == 403
        second = replay.json()["detail"]
        assert second["bits"] > first["bits"]
        assert client.post(login, json={**good, "proof": _solve(second)}).status_code == 200
        token = client.post(login, json=good).json()["access_token"]
        client.request(
            "DELETE",
            "/api/v1/accounts/me",
            headers={"Authorization": f"Bearer {token}"},
            json={"password": good["password"]},
        )
    assert email not in caplog.text.lower()
    assert bad["password"] not in caplog.text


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
                    "birth_date": "2000-01-01",
                    "terms_version": "1.0",
                    "terms_accepted": True,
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
            client.request(
                "DELETE",
                "/api/v1/accounts/me",
                headers={"Authorization": f"Bearer {token}"},
                json={"password": "correct-horse-battery-staple"},
            )
        client.__exit__(None, None, None)
