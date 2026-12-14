# Архитектура

## Общая схема

PartyUp — модульный монолит. Backend API и frontend находятся в одном репозитории, но запускаются отдельно. Docker Compose из backend/compose.yaml запускает PostgreSQL и FastAPI; frontend поднимается dev-сервером Vite.

~~~mermaid
flowchart LR
    Browser[Браузер]
    SPA[React SPA<br/>демо-данные и состояние страницы]
    API[FastAPI<br/>/api/v1]
    Modules[Модули API<br/>auth, profiles, discovery,<br/>matches, chat, moderation, accounts]
    ORM[SQLAlchemy 2.x async]
    DB[(PostgreSQL 17)]
    Migrations[Alembic migrations]

    Browser --> SPA
    SPA -. "интеграция с API пока не подключена" .-> API
    API --> Modules
    Modules --> ORM
    ORM --> DB
    Migrations --> DB
~~~

Пунктирная линия важна: frontend ещё не выполняет запросы к backend. Backend API можно проверять отдельно через Swagger.

## Backend

Точка сборки приложения — backend/app/main.py. Она создаёт FastAPI, настраивает CORS для origin из FRONTEND_URL и подключает версионированный маршрутизатор /api/v1.

backend/app/api/v1/router.py подключает функциональные модули:

| Модуль | Ответственность |
| --- | --- |
| abuse | Общие ограничения частоты запросов |
| auth | Регистрация, вход и выход |
| accounts | Чтение и удаление текущего аккаунта |
| profiles | Создание, редактирование и просмотр анкет и игровых предпочтений |
| discovery | Поиск анкет с фильтрами и пагинацией |
| matches | Лайки и список взаимных совпадений |
| chat | Чтение и отправка сообщений для совпадения |
| moderation | Блокировки и жалобы |

Каждый модуль содержит FastAPI-маршруты; входные и выходные данные валидируются Pydantic. Маршруты получают асинхронную SQLAlchemy-сессию и текущего пользователя через FastAPI dependencies. В текущем backend отдельные сервисный и repository слои не выделены: прикладная логика находится в модулях маршрутов.

## Доступ к данным и миграции

Модели SQLAlchemy находятся в backend/app/modules/*/models.py. Подключение к PostgreSQL и базовая metadata находятся в backend/app/db/. Миграции Alembic — в backend/migrations/versions/; при запуске API через Compose выполняется alembic upgrade head. Модуль abuse использует общие для процессов API [скользящие окна PostgreSQL](security.md#ограничения-запросов).

Ключевые ограничения данных заданы внешними ключами, уникальностью и check constraints. Удаление аккаунта каскадно удаляет его профиль и связанные с ним записи согласно FK в миграциях.

Для основных запросов добавлены составной индекс истории чата по `(match_id, created_at, id)` и индекс для фильтра по `player_matches.profile_high_id`; уникальный индекс пары уже покрывает фильтр по `profile_low_id`. Сортировка списка мэтчей по времени выполняется отдельно.

## Аутентификация и доступ

- Пароли хранятся в виде хешей Argon2id.
- После регистрации или входа backend выдаёт JWT access token; PyJWT подписывает и проверяет его только с HS256 и обязательными claims `sub`, `jti`, `iat`, `exp`.
- Идентификатор JWT-сессии сохраняется в token_sessions; выход отзывает текущую сессию.
- Защищённые маршруты требуют заголовок Authorization: Bearer <token>.
- Время жизни access token по умолчанию — 60 минут.
- Настройки поиска и Steam ID доступны владельцу анкеты; публичные ответы discovery и профиля их не раскрывают. Steam ID становится видим мэтчу только после взаимного лайка.
- CORS разрешает origin, заданный FRONTEND_URL.
- Авторизация, лайки, жалобы и чат возвращают 429 с Retry-After при превышении общего лимита.

Подробности границ доступа, хранения сессий и ограничения частоты запросов описаны в [модели безопасности](security.md).

## Границы и текущие ограничения

- Chat API работает поверх обычных HTTP GET/POST запросов; WebSocket и push-доставка не реализованы.
- Frontend хранит демонстрационные данные отдельно и пока не использует API.
- Подтверждение электронной почты и вход через Steam не реализованы.
- Workflow frontend проверяет сборку TypeScript/Vite; frontend-тестов в текущем package.json нет.
