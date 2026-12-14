# Статус MVP PartyUp

14 декабря 2026 года

| Область | Статус | Подтверждение |
| --- | --- | --- |
| Backend в `main` | Сделано | [PR #19](https://github.com/rome-crypto/PartyUp/pull/19) слит в `c349be3`. [Backend CI](https://github.com/rome-crypto/PartyUp/actions/runs/49293983875): Ruff, миграции PostgreSQL 17, 24 теста, Docker Compose и health check. |
| Backend ADR-0011 в `feature/sliding-window-rate-limits` | Сделано | Локально: Ruff, 33 теста, чистая PostgreSQL 17, откат и повторное применение `91dc74b20fa1` с переносом счётчика, `alembic check`, Docker Compose, `/` и `/api/v1/health`. Одно предупреждение Starlette о переходе с httpx. |
| CI для изменений ADR-0011 | Не сделано | Результаты CI для `c349be3` относятся только к предыдущей версии. |
| Интеграция интерфейса и сквозной сценарий в браузере | Не сделано | [Карта интеграции](frontend-integration.md). Клиенту также потребуется обработка `proof_required`. |

Дальнейшие задачи и продуктовые решения — в [ROADMAP](../ROADMAP.md).
