# Архитектура

[Вики проекта](README.md) · [ADR](adr/README.md) · [Модель данных](data-model.md)

## Общая схема

PartyUp — модульный монолит. В [корневом Compose](../compose.yaml) Nginx отдаёт сборку React и проксирует `/api/` в FastAPI. Из браузера доступен только порт 8080. При [раздельном запуске](development.md) Vite обслуживает интерфейс на порту 5173, а `backend/compose.yaml` запускает FastAPI и PostgreSQL.

~~~mermaid
flowchart LR
    Browser[Браузер]
    SPA[React SPA]
    API[FastAPI<br/>/api/v1]
    Modules[Модули API<br/>auth, profiles, discovery,<br/>matches, moderation, accounts]
    ORM[SQLAlchemy 2.x async]
    DB[(PostgreSQL 17)]
    Migrations[Alembic migrations]

    Browser --> SPA
    SPA -->|HTTP/JSON| API
    API --> Modules
    Modules --> ORM
    ORM --> DB
    Migrations --> DB
~~~

Интерфейс работает с [HTTP API](api.md). Отдельно проверить API можно через Swagger на `/docs`.

## Backend

Точка сборки приложения — backend/app/main.py. Она создаёт FastAPI, настраивает CORS для origin из FRONTEND_URL и подключает версионированный маршрутизатор /api/v1.

Маршруты подключаются в `backend/app/api/v1/router.py`. Модуль `abuse` применяется через middleware и вызовы из обработчиков.

| Модуль | Ответственность |
| --- | --- |
| abuse | Общие ограничения частоты запросов |
| auth | Регистрация, вход и выход |
| accounts | Чтение и удаление текущего аккаунта |
| profiles | Создание, редактирование и просмотр анкет и игровых предпочтений |
| discovery | Поиск анкет с фильтрами и пагинацией |
| matches | Лайки и список взаимных совпадений |
| moderation | Личные блокировки, жалобы, решения администратора и временные ограничения |

Pydantic проверяет входные и выходные данные. Обработчики получают асинхронную SQLAlchemy-сессию и текущего пользователя через зависимости FastAPI. Основная прикладная логика находится в модулях маршрутов.

## Доступ к данным и миграции

Модели SQLAlchemy находятся в backend/app/modules/*/models.py. Подключение к PostgreSQL и базовая metadata находятся в backend/app/db/. Миграции Alembic — в backend/migrations/versions/; при запуске API через Compose выполняется alembic upgrade head. Модуль abuse использует общие для процессов API [скользящие окна PostgreSQL](security.md#ограничения-запросов).

Ключевые ограничения данных заданы внешними ключами, уникальностью и check constraints. Удаление аккаунта каскадно удаляет его профиль и связанные с ним записи согласно FK в миграциях.

Для фильтра по `player_matches.profile_high_id` добавлен индекс; уникальный индекс пары уже покрывает фильтр по `profile_low_id`. Сортировка списка мэтчей по времени выполняется отдельно.

## Аутентификация и доступ

- Пароли хранятся в виде хешей Argon2id.
- После регистрации или входа backend выдаёт JWT access token; PyJWT подписывает и проверяет его только с HS256 и обязательными claims `sub`, `jti`, `iat`, `exp`.
- Идентификатор JWT-сессии сохраняется в token_sessions; выход отзывает текущую сессию.
- Защищённые маршруты требуют заголовок `Authorization: Bearer <token>`.
- Время жизни access token по умолчанию — 24 часа.
- Настройки поиска и Steam ID доступны владельцу анкеты; публичные ответы discovery и профиля их не раскрывают. Steam ID становится видим мэтчу только после взаимного лайка.
- CORS разрешает origin, заданный FRONTEND_URL.
- Авторизация, лайки и жалобы возвращают 429 с Retry-After при превышении общего лимита.

Подробности границ доступа, хранения сессий и ограничения частоты запросов описаны в [модели безопасности](security.md).

## Границы и текущие ограничения

- После совпадения игроки переходят в Steam для общения.
- Подтверждение электронной почты и вход через Steam не реализованы.
- Workflow frontend проверяет сборку TypeScript/Vite. [Сквозные тесты Playwright](../frontend/e2e/README.md) запускаются в отдельном workflow `playwright.yml`.
