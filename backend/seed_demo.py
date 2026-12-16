"""Тестовые анкеты для локальной демонстрации PartyUp."""

import asyncio
import secrets
from datetime import date
from urllib.parse import urlsplit
from uuid import uuid4

import asyncpg

from app.core.config import settings
from app.core.security import hash_password

PLAYERS = [
    ("Лис", 850, "carry", "Учусь на керри. Ищу спокойную пятёрку на вечер."),
    ("NightWave", 1560, "mid", "Играю на Паке и Лине, люблю активные ротации."),
    ("Кораблик", 2100, "offlane", "Собираю пати на выходные. Без тильта."),
    ("MangoRush", 2780, "soft_support", "Роумлю на Туске, ищу оффлейнера."),
    ("ВардыБудут", 3300, "hard_support", "Люблю Дизраптора. Играю после учёбы."),
    ("SnowFox", 3960, "carry", "Looking for a support to play ranked together."),
    ("Шторм", 4520, "mid", "Мид, два-три матча вечером по Москве."),
    ("IronLeaf", 5180, "offlane", "Играю на Марсе и Аксе. Нужна активная четвёрка."),
    ("Lotus", 6120, "soft_support", "Looking for a duo to practice lane combos."),
    ("ПятыйЭлемент", 7340, "hard_support", "Коллю по карте, играю турниры по выходным."),
]


async def seed(db):
    target = await db.fetchval(
        """SELECT p.id FROM player_profiles p JOIN users u ON u.id = p.user_id
           WHERE u.email = 'admin@partyup.test' AND u.is_active"""
    )
    if not target:
        raise SystemExit("Сначала создай анкету для admin@partyup.test.")

    created = 0
    for i, (name, mmr, role, bio) in enumerate(PLAYERS):
        email = f"demo.player{i + 1}@partyup.test"
        # Не меняем существующие аккаунты и не восстанавливаем снятые лайки.
        if await db.fetchval("SELECT 1 FROM users WHERE email = $1", email):
            continue

        user_id, profile_id = uuid4(), uuid4()
        await db.execute(
            """INSERT INTO users (id, email, password_hash, birth_date)
               VALUES ($1, $2, $3, $4)""",
            user_id,
            email,
            hash_password(secrets.token_urlsafe(32)),
            date(1997 + i, i + 1, 12),
        )
        await db.execute(
            """INSERT INTO player_profiles
               (id, user_id, nickname, mmr, bio, region, language, has_microphone, steam_id)
               VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)""",
            profile_id,
            user_id,
            name,
            mmr,
            bio,
            ["СНГ", "Европа", "Юго-Восточная Азия"][i % 3],
            "Английский" if i % 3 == 2 else "Русский",
            i % 3 != 1,
            f"partyup_demo_{profile_id.hex[:12]}",
        )
        await db.execute(
            "INSERT INTO player_roles (profile_id, role_code) VALUES ($1, $2)", profile_id, role
        )
        if i < 3:
            await db.execute(
                """INSERT INTO player_likes (id, from_profile_id, to_profile_id)
                   VALUES ($1, $2, $3)""",
                uuid4(),
                profile_id,
                target,
            )
        created += 1
    return created


async def main():
    url = settings.database_url.replace("postgresql+asyncpg://", "postgresql://")
    if urlsplit(url).hostname not in ("localhost", "127.0.0.1", "::1", "db"):
        raise SystemExit("Используй локальную базу данных.")
    db = await asyncpg.connect(url)
    try:
        async with db.transaction():
            created = await seed(db)
        print(f"Добавлено анкет: {created}")
    finally:
        await db.close()


if __name__ == "__main__":
    asyncio.run(main())
