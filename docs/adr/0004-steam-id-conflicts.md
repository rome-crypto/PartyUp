# Return a conflict for a duplicate Steam ID

[Оглавление ADR](README.md) · [Контракт анкеты](../api.md#анкета)

`player_profiles.steam_id` remains unique in PostgreSQL, and a duplicate value on profile creation or update returns HTTP 409. The database constraint remains authoritative for concurrent requests; after an integrity failure the request rolls back before checking whether the Steam ID is linked elsewhere. A matching Steam ID gets a specific conflict message, while other integrity conflicts return a generic profile conflict. This prevents an expected uniqueness conflict from surfacing as a server error without relying on a race-prone preflight check.
