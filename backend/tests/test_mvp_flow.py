from uuid import uuid4

from fastapi.testclient import TestClient

from app.main import app


def test_core_user_journey() -> None:
    client = TestClient(app)
    client.__enter__()
    suffix = uuid4().hex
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
        headers_a = {"Authorization": f"Bearer {token_a}"}
        headers_b = {"Authorization": f"Bearer {token_b}"}
        headers_c = {"Authorization": f"Bearer {token_c}"}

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
                "preferences": {"mmr_min": 2000, "mmr_max": 3000},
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
                "role_codes": ["carry"],
            },
        )
        profile_c = client.post(
            "/api/v1/profiles/me", headers=headers_c, json={"nickname": "Player C"}
        )
        assert profile_a.status_code == 201, profile_a.text
        assert profile_b.status_code == 201, profile_b.text
        assert profile_c.status_code == 201, profile_c.text
        profile_a_id = profile_a.json()["id"]
        profile_b_id = profile_b.json()["id"]
        assert (
            client.post(
                "/api/v1/profiles/me", headers=headers_a, json={"nickname": "Again"}
            ).status_code
            == 409
        )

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
        assert (
            client.get(f"/api/v1/matches/{match_id}/messages", headers=headers_c).status_code == 404
        )

        sent = client.post(
            f"/api/v1/matches/{match_id}/messages",
            headers=headers_a,
            json={"body": "Hi, want to play?"},
        )
        assert sent.status_code == 201, sent.text
        history = client.get(f"/api/v1/matches/{match_id}/messages", headers=headers_b)
        assert history.status_code == 200
        assert history.json()[0]["body"] == "Hi, want to play?"

        report = client.post(
            "/api/v1/reports",
            headers=headers_a,
            json={"profile_id": profile_b_id, "reason": "Test report"},
        )
        assert report.status_code == 201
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
        cleanup = client.delete(
            "/api/v1/accounts/me",
            headers={"Authorization": f"Bearer {relogin.json()['access_token']}"},
        )
        assert cleanup.status_code == 204
    finally:
        for _, token in users:
            client.delete("/api/v1/accounts/me", headers={"Authorization": f"Bearer {token}"})
        client.__exit__(None, None, None)
