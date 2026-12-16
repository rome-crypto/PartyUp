"""Короткий тест поиска на отдельном локальном экземпляре PartyUp."""

import json
from concurrent.futures import ThreadPoolExecutor
from time import perf_counter
from urllib.error import HTTPError
from urllib.request import Request, urlopen
from uuid import uuid4

API = "http://127.0.0.1:8080/api/v1"


def request(path, token=None, data=None):
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    body = json.dumps(data).encode() if data else None
    with urlopen(Request(API + path, body, headers), timeout=10) as response:
        return json.load(response)


def player():
    name = "Load" + uuid4().hex[:12]
    session = request("/auth/register", data={
        "email": name + "@example.com", "password": uuid4().hex,
        "birth_date": "2000-01-01", "terms_version": "1.0", "terms_accepted": True,
    })
    token = session["access_token"]
    request("/profiles/me", token, {"nickname": name, "steam_id": name, "is_searching": True})
    return token, name


def main():
    token, _ = player()
    _, target = player()
    path = "/discovery?nickname=" + target

    def search(_):
        start = perf_counter()
        profiles = request(path, token)
        if [profile["nickname"] for profile in profiles] != [target]:
            raise RuntimeError("Поиск вернул неверную анкету")
        return (perf_counter() - start) * 1000

    start = perf_counter()
    with ThreadPoolExecutor(max_workers=4) as pool:
        times = sorted(pool.map(search, range(60)))
    elapsed = perf_counter() - start
    print(f"60 поисков, 4 потока, {60 / elapsed:.1f} запросов/с, p95={times[56]:.0f} мс")
    try:
        request(path, token)
    except HTTPError as error:
        if error.code == 429 and error.headers.get("Retry-After"):
            print("61-й запрос: 429 с Retry-After")
            return
        raise
    raise RuntimeError("Не сработал лимит поиска")


if __name__ == "__main__":
    main()
