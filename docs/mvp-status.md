# Статус MVP PartyUp

16 декабря 2026 года

На `main` (`e863527`, PR #53) прошли [Backend CI](https://github.com/rome-crypto/PartyUp/actions/runs/49806134969), [Frontend CI](https://github.com/rome-crypto/PartyUp/actions/runs/49806134993), [Compose](https://github.com/rome-crypto/PartyUp/actions/runs/49806134989), [Playwright](https://github.com/rome-crypto/PartyUp/actions/runs/49806134706).

## История проверок до PR #53

| Область | Статус | Подтверждение |
| --- | --- | --- |
| Backend в `main` | Сделано | Backend CI и Frontend CI прошли на `bad4749` после PR #48. В ветке `chore/backend-audit` локально прошли Ruff, 38 тестов, `pip check` и `alembic check` на PostgreSQL 17. |
| Backend ADR-0011 в `feature/sliding-window-rate-limits` | Сделано | Локально: Ruff, 33 теста, чистая PostgreSQL 17, откат и повторное применение `91dc74b20fa1` с переносом счётчика, `alembic check`, Docker Compose, `/` и `/api/v1/health`. Одно предупреждение Starlette о переходе с httpx. |
| Подготовка API к подключению SPA | Сделано | Локально: миграции на чистой PostgreSQL 17, `alembic check`, Ruff, 35 тестов, включая CORS через TestClient и OpenAPI. Одно предупреждение Starlette об использовании httpx. |
| Базовая интеграция | Сделано | В `main` после PR #40 есть браузерная проверка двух игроков. В PR #48 подключено снятие лайка и проверено скрытие ссылки Steam. |
| API в `feature/backend-moderation` | Сделано | Роли, очередь, решения, временные ограничения, снятие лайков, обязательный Steam ID и удаление аккаунта с паролем. Локально: 37 тестов, Ruff, PostgreSQL 17, `alembic check`, обновление базы с дубликатами, откат, повторная миграция, Compose и health check. |
| Регистрация 18+ и модерация в [PR #42](https://github.com/rome-crypto/PartyUp/pull/42) | Сделано | Локально: 38 тестов, Ruff, `alembic check`. Миграция `263f16bce50c` проверена на чистой PostgreSQL 17 и при обновлении с `ab41c60384d2` и `ce7184a2d310`. |
| Переход на общение только в Steam | Сделано | В `feature/remove-chat` прошли 37 тестов, Ruff, Compose и `alembic check`. Проверены откат и защита непустой таблицы при [обновлении БД](data-model.md). |
| Интеграция регистрации и модерации | Сделано | В `main` вошли PR #45 и #46. По результатам этих PR три сценария Playwright прошли в Chromium, включая регистрацию 18+ и административную модерацию. |

Дальнейшие задачи и продуктовые решения — в [ROADMAP](../ROADMAP.md).
