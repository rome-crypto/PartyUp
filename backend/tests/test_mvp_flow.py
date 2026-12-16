import asyncio
from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, date, datetime, timedelta
from threading import Barrier
from uuid import UUID, uuid4

import asyncpg
from fastapi.testclient import TestClient

from app.core.config import settings
from app.main import app
from app.modules.accounts import age

REGISTRATION = {"birth_date": "2000-01-01", "terms_version": "1.0", "terms_accepted": True}

PASSWORD = {"password": "correct-horse-battery-staple"}


def delete_user(client, token):
    return client.request(
        "DELETE",
        "/api/v1/accounts/me",
        headers={"Authorization": f"Bearer {token}"},
        json=PASSWORD,
    )


def _unique_test_ip(suffix: str) -> str:
    return f"2001:db8:{':'.join(suffix[index : index + 4] for index in range(0, 24, 4))}"


def test_registration_and_public_age(monkeypatch) -> None:
    class Clock:
        instant = datetime(2026, 12, 14, 20, 59, tzinfo=UTC)

        @classmethod
        def now(cls, tz):
            return cls.instant.astimezone(tz)

    monkeypatch.setattr(age, "datetime", Clock)
    data = {
        **REGISTRATION,
        "birth_date": "2008-12-15",
        "email": f"{uuid4().hex}@example.test",
        "password": "x" * 15,
    }
    path = "/api/v1/auth/register"
    with TestClient(app, client=(_unique_test_ip(uuid4().hex), 50000)) as client:
        assert client.post(path, json=data).status_code == 422
        Clock.instant += timedelta(minutes=1)
        for invalid in (
            {"terms_accepted": False},
            {"terms_accepted": "true"},
            {"terms_version": "0.9"},
            {"password": "x" * 14},
            {"password": "x" * 129},
            {"birth_date": "2008-02-30"},
            {"birth_date": 0},
        ):
            assert client.post(path, json=data | invalid).status_code == 422

        response = client.post(path, json=data)
        assert response.status_code == 201
        assert response.json()["expires_in"] == 86400
        headers = {"Authorization": f"Bearer {response.json()['access_token']}"}
        profile = "/api/v1/profiles/me"
        created = client.post(
            profile, headers=headers, json={"nickname": "Birthday", "steam_id": uuid4().hex}
        )
        assert created.status_code == 201
        assert created.json()["age"] == 18
        for change in ({"age": 21}, {"birth_date": "2000-01-01"}):
            assert client.put(profile, headers=headers, json=change).status_code == 422
        Clock.instant += timedelta(days=365)
        public = client.get(f"/api/v1/profiles/{created.json()['id']}", headers=headers)
        assert public.json()["age"] == 19
        assert "birth_date" not in public.json()

    async def check_account() -> None:
        url = settings.database_url.replace("postgresql+asyncpg://", "postgresql://")
        connection = await asyncpg.connect(url)
        try:
            row = await connection.fetchrow(
                "SELECT birth_date, terms_version, terms_accepted_at FROM users WHERE email=$1",
                data["email"],
            )
            assert row["birth_date"] == date(2008, 12, 15)
            assert row["terms_version"] == "1.0"
            assert row["terms_accepted_at"] is not None
        finally:
            await connection.close()

    asyncio.run(check_account())


def test_core_user_journey() -> None:
    suffix = uuid4().hex
    client_ip = _unique_test_ip(suffix)
    client = TestClient(app, client=(client_ip, 50000))
    client.__enter__()
    users: list[tuple[str, str]] = []

    def register(name: str) -> tuple[str, str]:
        email = f"{name}-{suffix}@example.test"
        password = "correct-horse-battery-staple"
        response = client.post(
            "/api/v1/auth/register", json={**REGISTRATION, "email": email, "password": password}
        )
        assert response.status_code == 201
        token = response.json()["access_token"]
        users.append((email, token))
        return email, token

    try:
        _, token_a = register("player-a")
        _, token_b = register("player-b")
        _, token_c = register("player-c")
        _, token_d = register("player-d")
        headers_a = {"Authorization": f"Bearer {token_a}"}
        headers_b = {"Authorization": f"Bearer {token_b}"}
        headers_c = {"Authorization": f"Bearer {token_c}"}
        headers_d = {"Authorization": f"Bearer {token_d}"}

        assert client.get("/api/v1/accounts/me").status_code == 401
        duplicate = client.post(
            "/api/v1/auth/register",
            json={**REGISTRATION, "email": users[0][0], "password": "correct-horse-battery-staple"},
        )
        assert duplicate.status_code == 409
        invalid_login = client.post(
            "/api/v1/auth/login", json={"email": users[0][0], "password": "wrong-password"}
        )
        assert invalid_login.status_code == 401

        profile_a = client.post(
            "/api/v1/profiles/me",
            headers=headers_a,
            json={
                "nickname": "Player A",
                "avatar_url": "https://example.test/a.png",
                "steam_id": "76561198000000001",
                "mmr": 2500,
                "rank": "Archon",
                "region": "EU West",
                "language": "English",
                "play_style": "Team fights",
                "role_codes": ["mid"],
                "preferences": {
                    "mmr_min": 2000,
                    "mmr_max": 3000,
                    "preferred_region": "EU West",
                    "preferred_language": "English",
                    "mic_required": True,
                },
            },
        )
        profile_b = client.post(
            "/api/v1/profiles/me",
            headers=headers_b,
            json={
                "nickname": "Player B",
                "mmr": 2600,
                "region": "EU West",
                "language": "English",
                "has_microphone": True,
                "steam_id": "76561198000000002",
                "role_codes": ["carry"],
                "preferences": {
                    "mmr_min": 1200,
                    "preferred_region": "Private region preference",
                    "preferred_language": "Russian",
                },
            },
        )
        profile_c = client.post(
            "/api/v1/profiles/me",
            headers=headers_c,
            json={
                "nickname": "Player C",
                "steam_id": uuid4().hex,
                "mmr": 2800,
                "region": "NA",
                "language": "Russian",
                "has_microphone": True,
            },
        )
        profile_d = client.post(
            "/api/v1/profiles/me",
            headers=headers_d,
            json={
                "nickname": "Player D",
                "steam_id": uuid4().hex,
                "mmr": 3100,
                "region": "NA",
                "language": "Russian",
                "has_microphone": True,
            },
        )
        assert profile_a.status_code == 201, profile_a.text
        assert profile_b.status_code == 201, profile_b.text
        assert profile_c.status_code == 201, profile_c.text
        assert profile_d.status_code == 201, profile_d.text
        profile_a_id = profile_a.json()["id"]
        profile_b_id = profile_b.json()["id"]
        profile_c_id = profile_c.json()["id"]
        profile_d_id = profile_d.json()["id"]
        assert (
            client.post(
                "/api/v1/profiles/me", headers=headers_a, json={"nickname": "Again"}
            ).status_code
            == 409
        )

        invalid_partial_range = client.put(
            "/api/v1/profiles/me",
            headers=headers_a,
            json={"preferences": {"mmr_min": 3500}},
        )
        assert invalid_partial_range.status_code == 422
        invalid_null_updates = [
            {"nickname": None},
            {"is_searching": None},
            {"preferences": {"mic_required": None}},
        ]
        for payload in invalid_null_updates:
            response = client.put("/api/v1/profiles/me", headers=headers_a, json=payload)
            assert response.status_code == 422
        unchanged_profile = client.get("/api/v1/profiles/me", headers=headers_a).json()
        assert unchanged_profile["nickname"] == "Player A"
        assert unchanged_profile["preferences"]["mmr_min"] == 2000
        assert unchanged_profile["preferences"]["mmr_max"] == 3000

        saved_preferences_search = client.get("/api/v1/discovery", headers=headers_a)
        assert saved_preferences_search.status_code == 200
        assert [row["id"] for row in saved_preferences_search.json()] == [profile_b_id]
        assert "preferences" not in saved_preferences_search.json()[0]
        assert "steam_id" not in saved_preferences_search.json()[0]
        assert "preferences" in client.get("/api/v1/profiles/me", headers=headers_b).json()
        assert (
            client.get("/api/v1/profiles/me", headers=headers_b).json()["steam_id"]
            == "76561198000000002"
        )

        public_profile = client.get(f"/api/v1/profiles/{profile_b_id}", headers=headers_a)
        assert public_profile.status_code == 200, public_profile.text
        assert "preferences" not in public_profile.json()
        assert "steam_id" not in public_profile.json()

        private_language_search = client.get(
            "/api/v1/discovery?region=EU%20West&language=Russian", headers=headers_a
        )
        assert private_language_search.status_code == 200
        assert private_language_search.json() == []

        empty_text_filters_search = client.get(
            "/api/v1/discovery?region=&language=", headers=headers_a
        )
        assert empty_text_filters_search.status_code == 200
        assert [row["id"] for row in empty_text_filters_search.json()] == [profile_b_id]

        mmr_desc_search = client.get(
            "/api/v1/discovery?region=NA&language=Russian&mmr_min=0&mmr_max=5000&sort=mmr_desc",
            headers=headers_a,
        )
        assert mmr_desc_search.status_code == 200
        assert [row["id"] for row in mmr_desc_search.json()] == [profile_d_id, profile_c_id]
        mmr_asc_search = client.get(
            "/api/v1/discovery?region=NA&language=Russian&mmr_min=0&mmr_max=5000&sort=mmr_asc",
            headers=headers_a,
        )
        assert mmr_asc_search.status_code == 200
        assert [row["id"] for row in mmr_asc_search.json()] == [profile_c_id, profile_d_id]

        overridden_search = client.get(
            "/api/v1/discovery?region=NA&language=Russian&mmr_min=2500&mmr_max=3000",
            headers=headers_a,
        )
        assert overridden_search.status_code == 200
        assert [row["id"] for row in overridden_search.json()] == [profile_c_id]

        search = client.get(
            "/api/v1/discovery?region=EU%20West&language=English&mmr_min=2000",
            headers=headers_a,
        )
        assert search.status_code == 200
        assert [row["id"] for row in search.json()] == [profile_b_id]

        first_like = client.post(f"/api/v1/matches/likes/{profile_b_id}", headers=headers_a)
        assert first_like.status_code == 200
        assert first_like.json()["matched"] is False
        pending_for_a = client.get("/api/v1/matches/likes", headers=headers_a)
        pending_for_b = client.get("/api/v1/matches/likes", headers=headers_b)
        assert [row["id"] for row in pending_for_a.json()["outgoing"]["items"]] == [profile_b_id]
        assert pending_for_a.json()["outgoing"]["total"] == 1
        assert pending_for_a.json()["incoming"]["items"] == []
        assert [row["id"] for row in pending_for_b.json()["incoming"]["items"]] == [profile_a_id]
        assert pending_for_b.json()["incoming"]["total"] == 1
        assert pending_for_b.json()["outgoing"]["items"] == []
        assert "steam_id" not in pending_for_a.json()["outgoing"]["items"][0]
        second_like = client.post(f"/api/v1/matches/likes/{profile_a_id}", headers=headers_b)
        assert second_like.status_code == 200
        assert second_like.json()["matched"] is True
        match_id = second_like.json()["match_id"]
        pending_after_match = client.get("/api/v1/matches/likes", headers=headers_a).json()
        assert pending_after_match["incoming"]["items"] == []
        assert pending_after_match["incoming"]["total"] == 0
        assert pending_after_match["outgoing"]["items"] == []
        assert pending_after_match["outgoing"]["total"] == 0
        matches_for_a = client.get("/api/v1/matches", headers=headers_a)
        assert len(matches_for_a.json()) == 1
        assert matches_for_a.json()[0]["partner_steam_id"] == "76561198000000002"
        repeated_like = client.post(f"/api/v1/matches/likes/{profile_b_id}", headers=headers_a)
        assert repeated_like.status_code == 200
        assert repeated_like.json()["match_id"] == match_id
        like_attempts = [first_like, repeated_like]
        for _ in range(59):
            like_attempts.append(
                client.post(f"/api/v1/matches/likes/{profile_b_id}", headers=headers_a)
            )
        like_statuses = [response.status_code for response in like_attempts]
        assert like_statuses == [200] * 60 + [429]
        offline_profile = client.put(
            "/api/v1/profiles/me", headers=headers_b, json={"is_searching": False}
        )
        assert offline_profile.status_code == 200
        profile_for_match = client.get(f"/api/v1/profiles/{profile_b_id}", headers=headers_a)
        assert profile_for_match.status_code == 200, profile_for_match.text
        assert profile_for_match.json()["nickname"] == "Player B"
        assert "steam_id" not in profile_for_match.json()
        profile_for_non_match = client.get(f"/api/v1/profiles/{profile_b_id}", headers=headers_c)
        assert profile_for_non_match.status_code == 404
        offline_search = client.get("/api/v1/discovery", headers=headers_a)
        assert all(row["id"] != profile_b_id for row in offline_search.json())
        online_profile = client.put(
            "/api/v1/profiles/me", headers=headers_b, json={"is_searching": True}
        )
        assert online_profile.status_code == 200
        assert (
            client.get(f"/api/v1/matches/{match_id}/messages", headers=headers_c).status_code == 404
        )

        sent = client.post(
            f"/api/v1/matches/{match_id}/messages",
            headers=headers_a,
            json={"body": "Hi, want to play?"},
        )
        assert sent.status_code == 201, sent.text
        for index in range(59):
            repeated_message = client.post(
                f"/api/v1/matches/{match_id}/messages",
                headers=headers_a,
                json={"body": f"Message {index}"},
            )
            assert repeated_message.status_code == 201, repeated_message.text
        rate_limited_message = client.post(
            f"/api/v1/matches/{match_id}/messages",
            headers=headers_a,
            json={"body": "This message exceeds the limit"},
        )
        assert rate_limited_message.status_code == 429
        history = client.get(f"/api/v1/matches/{match_id}/messages?limit=60", headers=headers_b)
        assert history.status_code == 200
        assert any(message["body"] == "Hi, want to play?" for message in history.json())

        for index in range(5):
            report = client.post(
                "/api/v1/reports",
                headers=headers_a,
                json={"profile_id": profile_b_id, "reason": f"Test report {index}"},
            )
            assert report.status_code == (201 if index == 0 else 409), report.text
        rate_limited_report = client.post(
            "/api/v1/reports",
            headers=headers_a,
            json={"profile_id": profile_b_id, "reason": "One more report"},
        )
        assert rate_limited_report.status_code == 429
        assert len(client.get("/api/v1/reports/mine", headers=headers_a).json()) == 1

        blocked = client.put(f"/api/v1/blocks/{profile_b_id}", headers=headers_a)
        assert blocked.status_code == 204
        assert (
            client.get(f"/api/v1/matches/{match_id}/messages", headers=headers_b).status_code == 403
        )
        assert client.get("/api/v1/matches", headers=headers_a).json() == []
        remaining_profiles = client.get("/api/v1/discovery", headers=headers_a).json()
        assert all(profile["id"] != profile_b_id for profile in remaining_profiles)

        logout = client.post("/api/v1/auth/logout", headers=headers_a)
        assert logout.status_code == 204
        assert client.get("/api/v1/accounts/me", headers=headers_a).status_code == 401
        relogin = client.post(
            "/api/v1/auth/login",
            json={"email": users[0][0], "password": "correct-horse-battery-staple"},
        )
        assert relogin.status_code == 200
        cleanup = delete_user(client, relogin.json()["access_token"])
        assert cleanup.status_code == 204
    finally:
        for _, token in users:
            delete_user(client, token)
        client.__exit__(None, None, None)


def test_duplicate_steam_id_returns_conflict_on_create_and_update() -> None:
    suffix = uuid4().hex
    client_ip = _unique_test_ip(suffix)
    client = TestClient(app, client=(client_ip, 50000))
    client.__enter__()
    tokens: list[str] = []

    def register(name: str) -> str:
        response = client.post(
            "/api/v1/auth/register",
            json={
                **REGISTRATION,
                "email": f"{name}-{suffix}@example.test",
                "password": "correct-horse-battery-staple",
            },
        )
        assert response.status_code == 201, response.text
        token = response.json()["access_token"]
        tokens.append(token)
        return token

    try:
        token_a = register("steam-owner")
        token_b = register("steam-contender")
        headers_a = {"Authorization": f"Bearer {token_a}"}
        headers_b = {"Authorization": f"Bearer {token_b}"}

        owner_profile = client.post(
            "/api/v1/profiles/me",
            headers=headers_a,
            json={"nickname": "Steam owner", "steam_id": "76561198000000001"},
        )
        assert owner_profile.status_code == 201, owner_profile.text

        duplicate_create = client.post(
            "/api/v1/profiles/me",
            headers=headers_b,
            json={"nickname": "Steam contender", "steam_id": "76561198000000001"},
        )
        assert duplicate_create.status_code == 409, duplicate_create.text
        assert duplicate_create.json()["detail"] == "Steam ID is already linked to another profile"

        missing = client.post(
            "/api/v1/profiles/me", headers=headers_b, json={"nickname": "Steam contender"}
        )
        assert missing.status_code == 422
        contender_profile = client.post(
            "/api/v1/profiles/me",
            headers=headers_b,
            json={"nickname": "Steam contender", "steam_id": suffix},
        )
        assert contender_profile.status_code == 201, contender_profile.text

        duplicate_update = client.put(
            "/api/v1/profiles/me",
            headers=headers_b,
            json={"steam_id": "76561198000000001", "role_codes": ["mid"]},
        )
        assert duplicate_update.status_code == 409, duplicate_update.text
        assert duplicate_update.json()["detail"] == "Steam ID is already linked to another profile"
        unchanged_profile = client.get("/api/v1/profiles/me", headers=headers_b)
        assert unchanged_profile.status_code == 200
        assert unchanged_profile.json()["steam_id"] == suffix
        assert unchanged_profile.json()["preferred_roles"] == []
    finally:
        for token in tokens:
            delete_user(client, token)
        client.__exit__(None, None, None)


def test_concurrent_reciprocal_likes_create_match_and_enforce_chat_limit() -> None:
    suffix = uuid4().hex
    tokens: list[str] = []
    client_ip = _unique_test_ip(suffix)
    client = TestClient(app, client=(client_ip, 50000))
    client.__enter__()

    def register(name: str) -> str:
        response = client.post(
            "/api/v1/auth/register",
            json={
                **REGISTRATION,
                "email": f"{name}-{suffix}@example.test",
                "password": "correct-horse-battery-staple",
            },
        )
        assert response.status_code == 201, response.text
        token = response.json()["access_token"]
        tokens.append(token)
        return token

    try:
        token_a = register("parallel-a")
        token_b = register("parallel-b")
        headers_a = {"Authorization": f"Bearer {token_a}"}
        headers_b = {"Authorization": f"Bearer {token_b}"}
        profile_a = client.post(
            "/api/v1/profiles/me",
            headers=headers_a,
            json={"nickname": "Parallel A", "steam_id": uuid4().hex},
        )
        profile_b = client.post(
            "/api/v1/profiles/me",
            headers=headers_b,
            json={"nickname": "Parallel B", "steam_id": uuid4().hex},
        )
        assert profile_a.status_code == 201, profile_a.text
        assert profile_b.status_code == 201, profile_b.text
        profile_a_id = profile_a.json()["id"]
        profile_b_id = profile_b.json()["id"]

        like_barrier = Barrier(2)

        def send_like(request: tuple[str, dict[str, str]]) -> object:
            like_barrier.wait(timeout=10)
            return client.post(
                f"/api/v1/matches/likes/{request[0]}",
                headers=request[1],
            )

        with ThreadPoolExecutor(max_workers=2) as executor:
            likes = list(
                executor.map(
                    send_like,
                    [(profile_b_id, headers_a), (profile_a_id, headers_b)],
                )
            )
        assert [response.status_code for response in likes] == [200, 200]
        matches = client.get("/api/v1/matches", headers=headers_a)
        assert matches.status_code == 200, matches.text
        assert len(matches.json()) == 1
        match_id = matches.json()[0]["id"]

        message_url = f"/api/v1/matches/{match_id}/messages"
        message_barrier = Barrier(61)

        def send_parallel_message(index: int) -> object:
            message_barrier.wait(timeout=10)
            return client.post(
                message_url,
                headers=headers_a,
                json={"body": f"Parallel message {index}"},
            )

        with ThreadPoolExecutor(max_workers=61) as executor:
            messages = list(executor.map(send_parallel_message, range(61)))
        statuses = [response.status_code for response in messages]
        successful_messages = statuses.count(201)
        assert successful_messages == 60
        assert statuses.count(429) == 1
    finally:
        for token in tokens:
            delete_user(client, token)
        client.__exit__(None, None, None)


def test_chat_cursor_pages_messages_with_identical_timestamps() -> None:
    suffix = uuid4().hex
    client = TestClient(app, client=(_unique_test_ip(suffix), 50000))
    client.__enter__()
    tokens: list[str] = []

    def register(name: str) -> tuple[str, dict[str, str]]:
        response = client.post(
            "/api/v1/auth/register",
            json={
                **REGISTRATION,
                "email": f"{name}-{suffix}@example.test",
                "password": "correct-horse-battery-staple",
            },
        )
        assert response.status_code == 201, response.text
        token = response.json()["access_token"]
        tokens.append(token)
        return token, {"Authorization": f"Bearer {token}"}

    try:
        _, headers_a = register("cursor-a")
        _, headers_b = register("cursor-b")
        profile_a = client.post(
            "/api/v1/profiles/me",
            headers=headers_a,
            json={"nickname": "Cursor A", "steam_id": uuid4().hex},
        )
        profile_b = client.post(
            "/api/v1/profiles/me",
            headers=headers_b,
            json={"nickname": "Cursor B", "steam_id": uuid4().hex},
        )
        assert profile_a.status_code == 201, profile_a.text
        assert profile_b.status_code == 201, profile_b.text
        profile_a_id = profile_a.json()["id"]
        profile_b_id = profile_b.json()["id"]

        first_like = client.post(f"/api/v1/matches/likes/{profile_b_id}", headers=headers_a)
        second_like = client.post(f"/api/v1/matches/likes/{profile_a_id}", headers=headers_b)
        assert first_like.status_code == 200, first_like.text
        assert second_like.status_code == 200, second_like.text
        match_id = second_like.json()["match_id"]
        match_uuid = UUID(match_id)
        profile_a_uuid = UUID(profile_a_id)

        async def seed_messages_and_read_order() -> list[str]:
            database_url = settings.database_url.replace("postgresql+asyncpg://", "postgresql://")
            connection = await asyncpg.connect(database_url)
            message_ids = [uuid4() for _ in range(5)]
            timestamp = datetime(2026, 12, 1, tzinfo=UTC)
            try:
                await connection.executemany(
                    """
                    INSERT INTO chat_messages (id, match_id, sender_profile_id, body, created_at)
                    VALUES ($1, $2, $3, $4, $5)
                    """,
                    [
                        (message_id, match_uuid, profile_a_uuid, f"Message {index}", timestamp)
                        for index, message_id in enumerate(message_ids)
                    ],
                )
                rows = await connection.fetch(
                    """
                    SELECT id FROM chat_messages
                    WHERE match_id = $1
                    ORDER BY created_at ASC, id ASC
                    """,
                    match_uuid,
                )
                return [str(row["id"]) for row in rows]
            finally:
                await connection.close()

        expected = asyncio.run(seed_messages_and_read_order())
        message_url = f"/api/v1/matches/{match_id}/messages"
        first_page = client.get(f"{message_url}?limit=2", headers=headers_a)
        assert first_page.status_code == 200, first_page.text
        first_page_ids = [message["id"] for message in first_page.json()]
        assert first_page_ids == expected[-2:]

        second_page = client.get(
            f"{message_url}?limit=2&before_id={first_page_ids[0]}", headers=headers_a
        )
        assert second_page.status_code == 200, second_page.text
        second_page_ids = [message["id"] for message in second_page.json()]
        assert second_page_ids == expected[-4:-2]

        third_page = client.get(
            f"{message_url}?limit=2&before_id={second_page_ids[0]}", headers=headers_a
        )
        assert third_page.status_code == 200, third_page.text
        third_page_ids = [message["id"] for message in third_page.json()]
        assert third_page_ids == expected[:-4]
        assert third_page_ids + second_page_ids + first_page_ids == expected

        invalid_cursor = client.get(f"{message_url}?before_id={uuid4()}", headers=headers_a)
        assert invalid_cursor.status_code == 404
        obsolete_cursor = client.get(
            f"{message_url}?before=2026-12-01T00:00:00Z", headers=headers_a
        )
        assert obsolete_cursor.status_code == 422
    finally:
        for token in tokens:
            delete_user(client, token)
        client.__exit__(None, None, None)
