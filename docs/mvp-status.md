# Статус MVP PartyUp

15 декабря 2026 года

| Область | Статус | Подтверждение |
| --- | --- | --- |
| Backend в `main` с ADR-0011 | Сделано | [PR #21](https://github.com/rome-crypto/PartyUp/pull/21) слит в `20c2fc6`. [Backend CI](https://github.com/rome-crypto/PartyUp/actions/runs/49366684286) прошёл. Frontend CI прошёл на `6644925`, на `20c2fc6` не запускался из-за фильтра путей. |
| Backend ADR-0011 в `feature/sliding-window-rate-limits` | Сделано | Локально: Ruff, 33 теста, чистая PostgreSQL 17, откат и повторное применение `91dc74b20fa1` с переносом счётчика, `alembic check`, Docker Compose, `/` и `/api/v1/health`. Одно предупреждение Starlette о переходе с httpx. |
| Подготовка API к подключению SPA | Сделано | Локально: миграции на чистой PostgreSQL 17, `alembic check`, Ruff, 35 тестов, включая CORS через TestClient и OpenAPI. Одно предупреждение Starlette об использовании httpx. |
| Интеграция интерфейса и сквозной сценарий в браузере | Не сделано | [Карта интеграции](frontend-integration.md). Клиенту также потребуется обработка `proof_required`. |
| Регистрация в `feature/account-registration` | Сделано | 18+ по Москве, вычисление возраста, принятие соглашения, пароль 15–128 символов, токен на 24 часа. Локально: Ruff, 36 тестов, `alembic check`, чистая PostgreSQL 17, обновление базы со старой анкетой, откат и повторное применение `ab41c60384d2`. |
| Остальные правила [ADR-0012](adr/0012-educational-mvp.md) | Не сделано | Обязательный Steam ID, подтверждение удаления паролем, снятие лайка, серверная админка и подключение интерфейса. |

Дальнейшие задачи и продуктовые решения — в [ROADMAP](../ROADMAP.md).
