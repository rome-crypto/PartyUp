import asyncio
from concurrent.futures import ThreadPoolExecutor
from uuid import uuid4

import asyncpg
from fastapi.testclient import TestClient

from app.core.config import settings
from app.main import app

PASSWORD = "correct-horse-battery-staple"


async def execute(query, *args):
    url = settings.database_url.replace("postgresql+asyncpg://", "postgresql://")
    connection = await asyncpg.connect(url)
    try:
        return await connection.fetchval(query, *args)
    finally:
        await connection.close()


def register(client, email):
    credentials = {
        "email": email,
        "password": PASSWORD,
        "role": "admin",
        "birth_date": "2000-01-01",
        "terms_version": "1.0",
        "terms_accepted": True,
    }
    response = client.post("/auth/register", json=credentials)
    assert response.status_code == 201
    return {"Authorization": f"Bearer {response.json()['access_token']}"}


def player(client, nickname):
    email = f"{uuid4().hex}@example.test"
    headers = register(client, email)
    data = {"nickname": nickname, "steam_id": uuid4().hex, "mmr": 2500}
    result = client.post("/profiles/me", json=data, headers=headers)
    assert result.status_code == 201
    return headers, result.json()["id"], email


def browser():
    return TestClient(app, base_url="http://testserver/api/v1/", client=(uuid4().hex, 50000))


def test_admin_queue_decisions_and_expiry():
    with browser() as client:
        a, aid, _ = player(client, "Reporter")
        b, bid, _ = player(client, "Target")
        email = f"{uuid4().hex}@example.test"
        admin = register(client, email)
        assert client.get("/admin/reports").status_code == 401
        assert client.get("/accounts/me", headers=admin).json()["role"] == "user"
        assert client.get("/admin/reports", headers=admin).status_code == 403
        asyncio.run(execute("UPDATE users SET role='admin' WHERE email=$1", email))
        assert client.get("/accounts/me", headers=admin).json()["role"] == "admin"

        assert client.post(f"/matches/likes/{bid}", headers=a).status_code == 200
        match = client.post(f"/matches/likes/{aid}", headers=b).json()["match_id"]
        chat = f"/matches/{match}/messages"
        assert client.post(chat, headers=a, json={"body": "Hello"}).status_code == 201
        complaint = {"profile_id": bid, "reason": "Not their Steam ID"}

        def submit(_):
            return client.post("/reports", headers=a, json=complaint)

        with ThreadPoolExecutor(2) as pool:
            results = list(pool.map(submit, range(2)))
        assert sorted(r.status_code for r in results) == [201, 409]
        reports = client.get("/admin/reports?limit=100", headers=admin).json()
        report = next(item for item in reports if item["reported_profile_id"] == bid)
        assert report["reporter_profile_id"] == aid
        assert report["reporter_nickname"] == "Reporter"
        assert report["reported_nickname"] == "Target"
        assert report["reported_steam_id"]
        url = f"/admin/reports/{report['id']}/decision"
        reject = {"status": "rejected", "reply": "Not confirmed"}
        assert client.post(url, headers=a, json=reject).status_code == 403
        assert client.post(url, headers=admin, json=reject | {"reply": " "}).status_code == 422
        assert client.post(url, headers=admin, json=reject).status_code == 200
        assert client.post(url, headers=admin, json=reject).status_code == 409
        mine = client.get("/reports/mine", headers=a).json()
        assert mine[0]["reply"] == reject["reply"]
        assert "reported_steam_id" not in mine[0]
        assert client.get("/reports/mine", headers=b).json() == []

        for early_release in (True, False):
            report_id = submit(None).json()["id"]
            url = f"/admin/reports/{report_id}/decision"
            approve = {"status": "approved", "reply": "Confirmed", "block_hours": 24}
            assert client.post(url, headers=admin, json=approve).status_code == 200
            blocks = client.get("/admin/blocks", headers=admin).json()
            assert any(row["id"] == bid for row in blocks)
            assert client.get("/discovery", headers=b).status_code == 403
            change = client.put("/profiles/me", headers=b, json={"steam_id": uuid4().hex})
            assert change.status_code == 403
            assert client.get(f"/profiles/{bid}", headers=a).status_code == 404
            assert client.get("/matches", headers=a).json() == []
            assert client.get("/matches/likes", headers=b).status_code == 403
            assert client.post(f"/matches/likes/{bid}", headers=a).status_code == 404
            assert client.get(chat, headers=a).status_code == 403
            assert client.get(chat, headers=b).status_code == 403
            assert client.delete(f"/admin/blocks/{bid}", headers=b).status_code == 403
            if early_release:
                assert client.delete(f"/admin/blocks/{bid}", headers=admin).status_code == 204
            else:
                asyncio.run(
                    execute("UPDATE player_profiles SET blocked_until=now() WHERE id=$1", bid)
                )
            assert client.get("/matches", headers=a).json()[0]["id"] == match
            assert client.get(chat, headers=b).json()[0]["body"] == "Hello"


def test_unlike_and_password_protected_deletion():
    with browser() as client:
        prefix = uuid4().hex[:8]
        a, aid, email = player(client, prefix + "A")
        b, bid, _ = player(client, prefix + "B")
        c, cid, _ = player(client, prefix + "C")
        assert client.put("/profiles/me", headers=c, json={"mmr": 3000}).status_code == 200
        for order, expected in (("mmr_asc", [bid, cid]), ("mmr_desc", [cid, bid])):
            for offset, target in enumerate(expected):
                query = f"/discovery?nickname={prefix}&sort={order}&limit=1&offset={offset}"
                assert client.get(query, headers=a).json()[0]["id"] == target
        like = f"/matches/likes/{bid}"
        client.post(like, headers=a)
        assert client.delete(like, headers=a).status_code == 204
        assert client.get("/matches/likes", headers=b).json()["incoming"]["total"] == 0
        client.post(like, headers=a)
        match = client.post(f"/matches/likes/{aid}", headers=b).json()["match_id"]
        chat = f"/matches/{match}/messages"
        assert client.post(chat, headers=a, json={"body": "Hello"}).status_code == 201
        assert client.get(chat, headers=c).status_code == 404
        for _ in range(2):
            assert client.delete(like, headers=a).status_code == 204
        assert client.get(chat, headers=b).status_code == 404
        assert client.get("/matches", headers=b).json() == []
        assert client.get("/matches/likes", headers=a).json()["incoming"]["total"] == 1
        count = "SELECT count(*) FROM chat_messages WHERE match_id=$1"
        assert asyncio.run(execute(count, match)) == 0
        new_match = client.post(like, headers=a).json()["match_id"]
        assert new_match != match
        new_chat = f"/matches/{new_match}/messages"
        assert client.post(new_chat, headers=b, json={"body": "Again"}).status_code == 201
        client.post("/reports", headers=b, json={"profile_id": aid, "reason": "Complaint"})
        path = "/accounts/me"
        assert client.delete(path, headers=a).status_code == 422
        wrong = client.request("DELETE", path, headers=a, json={"password": "wrong"})
        assert wrong.status_code == 403
        assert client.get(path, headers=a).status_code == 200
        deleted = client.request("DELETE", path, headers=a, json={"password": PASSWORD})
        assert deleted.status_code == 204
        assert client.get(path, headers=a).status_code == 401
        assert client.get("/reports/mine", headers=b).json() == []
        assert client.get("/matches", headers=b).json() == []
        assert asyncio.run(execute(count, new_match)) == 0
        fresh = register(client, email)
        assert client.get("/profiles/me", headers=fresh).status_code == 404
        assert client.get("/discovery", headers=fresh).status_code == 409
