# Статус MVP PartyUp

16 декабря 2026 года

| Область | Статус | Подтверждение |
| --- | --- | --- |
| Backend в `main` с ADR-0011 | Сделано | [PR #21](https://github.com/rome-crypto/PartyUp/pull/21) слит в `20c2fc6`. [Backend CI](https://github.com/rome-crypto/PartyUp/actions/runs/49366684286) прошёл. Frontend CI прошёл на `6644925`, на `20c2fc6` не запускался из-за фильтра путей. |
| Backend ADR-0011 в `feature/sliding-window-rate-limits` | Сделано | Локально: Ruff, 33 теста, чистая PostgreSQL 17, откат и повторное применение `91dc74b20fa1` с переносом счётчика, `alembic check`, Docker Compose, `/` и `/api/v1/health`. Одно предупреждение Starlette о переходе с httpx. |
| Подготовка API к подключению SPA | Сделано | Локально: миграции на чистой PostgreSQL 17, `alembic check`, Ruff, 35 тестов, включая CORS через TestClient и OpenAPI. Одно предупреждение Starlette об использовании httpx. |
| Базовая интеграция | Сделано | В `main` после PR #40 есть браузерная проверка двух игроков. Новые формы отслеживаются отдельно в #30, #31 и #43. |
| API в `feature/backend-moderation` | Сделано | Роли, очередь, решения, временные ограничения, снятие лайков, обязательный Steam ID и удаление аккаунта с паролем. Локально: 37 тестов, Ruff, PostgreSQL 17, `alembic check`, обновление базы с дубликатами, откат, повторная миграция, Compose и health check. |
| Регистрация 18+ и модерация в [PR #42](https://github.com/rome-crypto/PartyUp/pull/42) | Сделано | Локально: 38 тестов, Ruff, `alembic check`. Миграция `263f16bce50c` проверена на чистой PostgreSQL 17 и при обновлении с `ab41c60384d2` и `ce7184a2d310`. |
| Переход на общение только в Steam | Сделано | В `feature/remove-chat` прошли 37 тестов, Ruff, Compose и `alembic check`. Проверены откат и защита непустой таблицы при [обновлении БД](data-model.md). |
| Совместный выпуск с интерфейсом | Не сделано | Форма из `main` отправляет только email и пароль. В новом API такой запрос возвращает `422`. Обновить форму и Playwright в #31 и повторить сквозной сценарий. |

Дальнейшие задачи и продуктовые решения — в [ROADMAP](../ROADMAP.md).
