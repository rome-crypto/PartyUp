# PartyUp

PartyUp — веб-платформа для поиска тиммейтов в Dota 2 по рейтингу, позициям, региону и игровым предпочтениям.

**Команда:** Григорий Антонович Ваганов, Максим Рустамович Мусин, Михаил Антонович Островский.

## Текущее состояние

Backend содержит MVP API для аккаунтов, анкет, поиска игроков, лайков и взаимных совпадений, чата, блокировок и жалоб. Данные хранятся в PostgreSQL, схема обновляется миграциями Alembic.

Frontend — React SPA. Регистрация, вход, анкеты, поиск, лайки, мэтчи, жалобы и личные блокировки работают через API. После взаимного лайка игроки могут перейти в Steam.

## Возможности backend

- Регистрация, вход и выход; пароли хешируются Argon2id, JWT-сессии можно отозвать при выходе.
- Создание, просмотр и изменение анкеты игрока, включая Steam ID, MMR или ранг, позиции и статус поиска.
- Настройки поиска по диапазону MMR, региону, языку и необходимости микрофона.
- Поиск анкет по никнейму, позиции, региону, языку и MMR.
- Односторонние лайки, автоматическое создание взаимного совпадения и просмотр списка совпадений.
- Персональный чат для участников совпадения с сохранением сообщений в БД.
- Блокировка игрока, отправка и просмотр своих жалоб.
- Удаление аккаунта и связанных записей.

## Технологии

| Часть | Технологии |
| --- | --- |
| Backend | Python 3.14, FastAPI, Pydantic, SQLAlchemy 2.x async, Alembic |
| Хранение данных | PostgreSQL 17 |
| Аутентификация | JWT, Argon2id |
| Frontend | React 19, TypeScript, Vite, Tailwind CSS 4 |
| Запуск и CI | Docker Compose, GitHub Actions |

Архитектура — модульный монолит в одном репозитории. Обзор модулей, модели данных, API и команды разработки собраны в [вики проекта](docs/README.md).

## Запуск всего проекта

Подготовьте `backend/.env` по инструкции ниже. Из корня репозитория выполните в Docker Compose 2.24.4 или новее:

```bash
docker compose --env-file backend/.env up --build --wait
```

Откройте [PartyUp](http://127.0.0.1:8080/) и [проверку API](http://127.0.0.1:8080/api/v1/health). Nginx передаёт запросы `/api/` в FastAPI. PostgreSQL и API доступны только внутри сети Compose. Для остановки выполните `docker compose --env-file backend/.env down` из корня. У этого запуска свой том PostgreSQL, отдельный от запуска из `backend/`.

Для демонстрации на Render создайте Blueprint из `render.yaml` в ветке `main` после слияния изменений. Он создаёт PostgreSQL и один веб-сервис для SPA и API. При старте применяются миграции. Обновления запускаются вручную; после развёртывания проверьте `/` и `/api/v1/health` на адресе сервиса.

## Быстрый запуск backend

Нужны Docker с Compose и Git.

В PowerShell:

~~~powershell
cd backend
Copy-Item .env.example .env
~~~

В macOS или Linux:

~~~sh
cd backend
cp .env.example .env
~~~

Откройте backend/.env и задайте POSTGRES_PASSWORD и JWT_SECRET_KEY случайными значениями. Шаблон намеренно оставляет их пустыми, поэтому Compose остановится, пока вы не зададите секреты. Для генерации двух отдельных значений по 32 случайных байта можно выполнить `openssl rand -hex 32`; hex-пароль PostgreSQL безопасно помещается в URL подключения. Затем из каталога backend/ запустите:

~~~sh
docker compose --env-file .env up --build
~~~

Compose запустит PostgreSQL и API. Контейнер API применит миграции Alembic перед стартом.

- Swagger / OpenAPI: http://localhost:8000/docs
- Проверка API: http://localhost:8000/api/v1/health
- PostgreSQL с хоста: localhost:5433 по умолчанию

Остановить контейнеры можно командой docker compose down из backend/. Данные БД остаются в Docker volume postgres_data. Команда docker compose down -v удаляет этот локальный volume вместе с данными.

## Запуск frontend

Сначала запустите API. Затем из корня проекта запустите frontend в отдельном терминале.

~~~sh
cd frontend
npm ci
npm run dev
~~~

Откройте локальный адрес, который напечатает Vite. Проверка production-сборки:

~~~sh
npm run build
~~~

Анкеты, поиск, лайки, мэтчи, жалобы и личные блокировки используют API. Для проверки сценария с двумя аккаунтами см. [запуск Playwright на отдельной базе](frontend/e2e/README.md).

## Проверки backend

Для запуска проверок нужны Python 3.14, установленные dev-зависимости и доступная тестовая PostgreSQL. Из каталога backend/:

~~~sh
python -m pip install -e ".[dev]"
ruff check .
ruff format --check .
pytest -v
~~~

В `.github/workflows/` находятся проверки backend, production-сборки frontend, запуска всего проекта через Compose и сценария Playwright. Локально сквозная проверка запускается командой `npm run test:e2e` из `frontend/` с отдельной тестовой базой.

## Документация

- [Вики проекта](docs/README.md)
- [Архитектура](docs/architecture.md)
- [Модель предметной области и БД](docs/data-model.md)
- [HTTP API](docs/api.md)
- [Запуск, проверки и CI](docs/development.md)
- [Глоссарий](GLOSSARY.md)
- [Инструкция для backend](backend/README.md)
