from concurrent.futures import ThreadPoolExecutor
from threading import Barrier
from uuid import uuid4

from fastapi.testclient import TestClient

from app.main import app


def _unique_test_ip(suffix: str) -> str:
    return f"2001:db8:{':'.join(suffix[index : index + 4] for index in range(0, 24, 4))}"


def test_core_user_journey() -> None:
    suffix = uuid4().hex
    client_ip = _unique_test_ip(suffix)
    client = TestClient(app, client=(client_ip, 50000))
    client.__enter__()
    users: list[tuple[str, str]] = []

    def register(name: str) -> tuple[str, str]:
        email = f"{name}-{suffix}@example.test"
        password = "correct-horse-battery-staple"
        response = client.post("/api/v1/auth/register", json={"email": email, "password": password})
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
            json={"email": users[0][0], "password": "correct-horse-battery-staple"},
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
                "age": 22,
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
                "role_codes": ["carry"],
            },
        )
        profile_c = client.post(
            "/api/v1/profiles/me",
            headers=headers_c,
            json={
                "nickname": "Player C",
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
                "mmr": 2800,
                "region": "NA",
                "language": "Russian",
                "has_microphone": False,
            },
        )
        assert profile_a.status_code == 201, profile_a.text
        assert profile_b.status_code == 201, profile_b.text
        assert profile_c.status_code == 201, profile_c.text
        assert profile_d.status_code == 201, profile_d.text
        profile_a_id = profile_a.json()["id"]
        profile_b_id = profile_b.json()["id"]
        profile_c_id = profile_c.json()["id"]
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

        empty_text_filters_search = client.get(
            "/api/v1/discovery?region=&language=", headers=headers_a
        )
        assert empty_text_filters_search.status_code == 200
        assert [row["id"] for row in empty_text_filters_search.json()] == [profile_b_id]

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
        second_like = client.post(f"/api/v1/matches/likes/{profile_a_id}", headers=headers_b)
        assert second_like.status_code == 200
        assert second_like.json()["matched"] is True
        match_id = second_like.json()["match_id"]
        assert len(client.get("/api/v1/matches", headers=headers_a).json()) == 1
        repeated_like = client.post(f"/api/v1/matches/likes/{profile_b_id}", headers=headers_a)
        assert repeated_like.status_code == 200
        assert repeated_like.json()["match_id"] == match_id
        for _ in range(28):
            repeated_like = client.post(f"/api/v1/matches/likes/{profile_b_id}", headers=headers_a)
            assert repeated_like.status_code == 200
        rate_limited_like = client.post(f"/api/v1/matches/likes/{profile_b_id}", headers=headers_a)
        assert rate_limited_like.status_code == 429
        assert (
            client.get(f"/api/v1/matches/{match_id}/messages", headers=headers_c).status_code == 404
        )

        sent = client.post(
            f"/api/v1/matches/{match_id}/messages",
            headers=headers_a,
            json={"body": "Hi, want to play?"},
        )
        assert sent.status_code == 201, sent.text
        for index in range(19):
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
        history = client.get(f"/api/v1/matches/{match_id}/messages", headers=headers_b)
        assert history.status_code == 200
        assert any(message["body"] == "Hi, want to play?" for message in history.json())

        for index in range(5):
            report = client.post(
                "/api/v1/reports",
                headers=headers_a,
                json={"profile_id": profile_b_id, "reason": f"Test report {index}"},
            )
            assert report.status_code == 201, report.text
        rate_limited_report = client.post(
            "/api/v1/reports",
            headers=headers_a,
            json={"profile_id": profile_b_id, "reason": "One more report"},
        )
        assert rate_limited_report.status_code == 429
        assert len(client.get("/api/v1/reports/mine", headers=headers_a).json()) == 5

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
        cleanup = client.delete(
            "/api/v1/accounts/me",
            headers={"Authorization": f"Bearer {relogin.json()['access_token']}"},
        )
        assert cleanup.status_code == 204
    finally:
        for _, token in users:
            client.delete("/api/v1/accounts/me", headers={"Authorization": f"Bearer {token}"})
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

        contender_profile = client.post(
            "/api/v1/profiles/me", headers=headers_b, json={"nickname": "Steam contender"}
        )
        assert contender_profile.status_code == 201, contender_profile.text

        duplicate_update = client.put(
            "/api/v1/profiles/me",
            headers=headers_b,
            json={"steam_id": "76561198000000001"},
        )
        assert duplicate_update.status_code == 409, duplicate_update.text
        assert duplicate_update.json()["detail"] == "Steam ID is already linked to another profile"
        unchanged_profile = client.get("/api/v1/profiles/me", headers=headers_b)
        assert unchanged_profile.status_code == 200
        assert unchanged_profile.json()["steam_id"] is None
    finally:
        for token in tokens:
            client.delete("/api/v1/accounts/me", headers={"Authorization": f"Bearer {token}"})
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
            json={"nickname": "Parallel A"},
        )
        profile_b = client.post(
            "/api/v1/profiles/me",
            headers=headers_b,
            json={"nickname": "Parallel B"},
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
        message_barrier = Barrier(21)

        def send_parallel_message(index: int) -> object:
            message_barrier.wait(timeout=10)
            return client.post(
                message_url,
                headers=headers_a,
                json={"body": f"Parallel message {index}"},
            )

        with ThreadPoolExecutor(max_workers=21) as executor:
            messages = list(executor.map(send_parallel_message, range(21)))
        statuses = [response.status_code for response in messages]
        assert statuses.count(201) == 20
        assert statuses.count(429) == 1
    finally:
        for token in tokens:
            client.delete(
                "/api/v1/accounts/me",
                headers={"Authorization": f"Bearer {token}"},
            )
        client.__exit__(None, None, None)
