# PostgreSQL-backed request limits

[Оглавление ADR](README.md) · [Безопасность](../security.md#ограничения-запросов)

> Историческое решение. Фиксированные окна и пороги заменены [ADR-0011](0011-strict-sliding-window-abuse-controls.md). Чат удалён [миграцией `7e21c458db90`](../data-model.md#история-схемы).

Rate limits for authentication, likes, reports, and chat use atomic PostgreSQL upserts keyed by an HMAC of the request scope and subject; the HMAC key is domain-separated from the JWT signing secret. This keeps counters consistent across API processes without adding Redis to the stack; fixed windows are an acceptable MVP trade-off, while stale counters are periodically removed. Initial limits are 5 registrations per 10 minutes/IP, 10 logins per minute/IP plus 20 per 15 minutes per email/IP pair, 30 likes per minute/profile, 5 reports per hour/profile, and 20 messages per minute/profile. Pairing email with IP prevents one source from blocking a player’s login from other networks. `Retry-After` tells clients when the window resets. Client IP limits use the direct ASGI connection address and do not trust forwarded headers.
