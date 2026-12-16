# PyJWT для access token

[Оглавление ADR](README.md) · [Аккаунты и access token](../security.md#аккаунты-и-access-token)

Ручная сборка и разбор JWT в `security.py` заменены PyJWT, ограниченной алгоритмом HS256 и обязательными claims `sub`, `jti`, `iat`, `exp`. Это переносит проверку подписи, алгоритма и срока действия на поддерживаемую библиотеку, сохраняя JWT-сессии в PostgreSQL для отзыва токенов.
