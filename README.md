# PartyUp

PartyUp — веб-платформа для поиска тиммейтов в Dota 2 по рейтингу, позициям, региону и игровым предпочтениям.

**Команда:** Григорий Антонович Ваганов, Максим Рустамович Мусин, Михаил Антонович Островский.

## Текущее состояние

Backend содержит MVP API для аккаунтов, анкет, поиска игроков, лайков и взаимных совпадений, блокировок и жалоб. Данные хранятся в PostgreSQL, схема обновляется миграциями Alembic.

Frontend — React SPA с авторизацией, анкетами, поиском, лайками, мэтчами и жалобами через API. [Администратор](docs/development.md#тестовый-администратор) открывает «Модерацию» из «Моей анкеты».

## Возможности backend

- Регистрация, вход и выход; пароли хешируются Argon2id, JWT-сессии можно отозвать при выходе.
- Создание, просмотр и изменение анкеты игрока, включая Steam ID, MMR или ранг, позиции и статус поиска.
- Настройки поиска по диапазону MMR, региону, языку и необходимости микрофона.
- Поиск анкет по никнейму, позиции, региону, языку и MMR.
- Односторонние лайки, автоматическое создание взаимного совпадения и просмотр списка совпадений.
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

### Тестовые анкеты

В локальном приложении зарегистрируй `admin@partyup.test` и создай анкету. Из папки `backend` в Git Bash выполни команду при запущенном Compose.

```bash
docker compose --env-file .env exec -T api python - < seed_demo.py
```

Скрипт создаёт 10 игроков с тестовыми ссылками Steam. Лис, NightWave и Кораблик ставят лайк указанной анкете. Обнови страницу, чтобы увидеть лайки. Права администратора не выдаются. При повторном запуске существующие аккаунты пропускаются, снятые лайки не восстанавливаются.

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

Тестовая конфигурация CI описана в .github/workflows/backend-ci.yml. Frontend workflow устанавливает зависимости и проверяет production-сборку. Сквозная проверка запускается отдельно командой `npm run test:e2e` из `frontend/`.

## Документация

- [Вики проекта](docs/README.md)
- [Архитектура](docs/architecture.md)
- [Модель предметной области и БД](docs/data-model.md)
- [HTTP API](docs/api.md)
- [Запуск, проверки и CI](docs/development.md)
- [Глоссарий](GLOSSARY.md)
- [Инструкция для backend](backend/README.md)
