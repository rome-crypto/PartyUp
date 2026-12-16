# Разработка и эксплуатация

[Вики проекта](README.md) · [Статус проверок](mvp-status.md) · [Инженерные соглашения](../AGENTS.md)

## Требования

- Docker Engine и Docker Compose — для запуска PostgreSQL и API.
- Python 3.14 — для локальных проверок backend.
- Node.js 20.19+ (ветка 20.x) или 22.12+ — для frontend; версии указаны в frontend/package.json.

Для запуска всего приложения через Nginx на порту 8080 используйте [корневой Compose](../README.md#быстрый-старт). Ниже описан режим разработки с отдельным Vite.

## Запуск backend через Docker Compose

Compose-файл находится в backend/compose.yaml.

1. Перейдите в backend/.
2. Скопируйте .env.example в .env.
3. Задайте отдельные случайные значения для POSTGRES_PASSWORD и JWT_SECRET_KEY. Шаблон оставляет их пустыми, а Compose завершится с ошибкой, если значения не заданы. `openssl rand -hex 32` генерирует подходящий секрет.
4. Запустите docker compose --env-file .env up --build.

API будет доступен на порту 8000, PostgreSQL — на порту 5433 только на локальном loopback-интерфейсе. В контейнерной сети API подключается к PostgreSQL по адресу сервиса db. Перед запуском FastAPI применяет миграции Alembic.

Остановить контейнеры: docker compose down. Данные остаются в volume postgres_data. Удаление volume командой docker compose down -v уничтожит локальную БД.

## Переменные окружения

| Переменная | Назначение |
| --- | --- |
| DATABASE_URL | URL PostgreSQL с async-драйвером asyncpg |
| POSTGRES_DB, POSTGRES_USER, POSTGRES_PASSWORD | Учётные данные контейнера PostgreSQL |
| POSTGRES_PORT | Порт PostgreSQL на хосте; по умолчанию 5433 |
| API_PORT | Порт API на хосте; по умолчанию 8000 |
| JWT_SECRET_KEY | Обязательный секрет подписи JWT, минимум 32 символа |
| DEBUG | Режим отладки приложения, по умолчанию выключен |
| MAX_BODY_BYTES | Максимальный размер тела запроса в байтах, по умолчанию 65536 |
| LIMITS__… | Положительные целые пороги из [ADR-0011](adr/0011-strict-sliding-window-abuse-controls.md). Имена переменных в `backend/compose.yaml`, например `LIMITS__SEARCH=60` |
| FRONTEND_URL | Разрешённый CORS origin; по умолчанию http://localhost:5173 |

Файл .env не следует коммитить. Используйте URL-безопасный hex-пароль, поскольку Compose формирует из него DATABASE_URL. Для тестов задавайте отдельную тестовую базу и секреты в DATABASE_URL и JWT_SECRET_KEY.

При переходе на `91dc74b20fa1` остановите старые процессы API перед миграцией: формат счётчиков меняется. Старые запросы учитываются по времени последнего обращения, а смешанный счётчик успешных и неудачных входов по паре email+IP сбрасывается. После миграции запускайте все процессы с одинаковыми секретами и лимитами.

## Запуск frontend

В отдельном терминале выполните из frontend/:

~~~sh
npm ci
npm run dev
~~~

Vite напечатает адрес приложения. Проверьте, что он совпадает с `FRONTEND_URL` API. Для проверки только сборки используйте `npm run build`, для совместного сценария — [инструкцию Playwright](../frontend/e2e/README.md).

## Тестовый администратор

На локальной тестовой базе зарегистрируйте отдельный аккаунт и получите его UUID из `GET /api/v1/accounts/me`. Из `backend/` откройте `docker compose exec db sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"'`. Замените UUID ниже на полученный и убедитесь, что изменена одна строка:

```sql
UPDATE users SET role = 'admin' WHERE id = '00000000-0000-0000-0000-000000000000' RETURNING id, role;
```

Проверьте `GET /api/v1/admin/reports` этим аккаунтом и отказ `403` для обычного игрока. Для отзыва прав повторите команду с `role = 'user'`. Роль проверяется по базе при каждом запросе.

## Backend проверки

Создайте отдельную тестовую базу PostgreSQL. Задайте `DATABASE_URL` вида `postgresql+asyncpg://user:password@localhost:5433/partyup_test` и `JWT_SECRET_KEY`. В Windows установите `python -m pip install tzdata` для `Europe/Moscow`. Из `backend/` выполните:

~~~sh
python -m pip install -e ".[dev]"
ruff check .
ruff format --check .
alembic upgrade head
pytest -v
~~~

Тесты backend используют PostgreSQL; DATABASE_URL и JWT_SECRET_KEY должны указывать на тестовое окружение. В GitHub Actions для backend поднимается отдельный сервис PostgreSQL 17.

Для быстрой проверки валидации анкеты без запуска PostgreSQL можно отдельно выполнить `python -m pytest -v tests/test_profile_schemas.py` из `backend/`.

Чтобы вручную применить миграции из настроенного backend-окружения:

~~~sh
alembic upgrade head
~~~

## CI

Workflow-файлы находятся в .github/workflows/.

| Workflow | Проверки |
| --- | --- |
| backend-ci.yml | Python 3.14, PostgreSQL 17, Ruff lint/format, alembic upgrade head, pytest -v, Docker Compose health smoke check |
| frontend-ci.yml | Node.js 22, npm ci, проверка типов TypeScript и production build |
| compose.yml | Запуск всего проекта, нагрузка, резервная копия и восстановление PostgreSQL |
| playwright.yml | Сквозные тесты в Chrome, Firefox и Edge на отдельной базе |
| availability.yml | Ручная и периодическая проверка опубликованного сайта и API при заданном `PARTYUP_URL` |

Локально из `frontend/`: `npm run test:e2e` проверяет приложение с API, `npm run test:a11y` — интерфейс с подменёнными ответами. [Подготовка браузеров и базы](../frontend/e2e/README.md).

## Эксплуатация

Команды ниже выполняются из корня репозитория.

### Демонстрация и мониторинг

Демо опубликовано на [Render](https://partyup-demo.onrender.com/). [Blueprint](../render.yaml) описывает PostgreSQL 17 и один веб-сервис для SPA и API. [Стартовый скрипт](../deploy/start.sh) формирует строку подключения из переменной Render, применяет миграции и запускает Uvicorn. Настройка `autoDeployTrigger: checksPass` задаёт автоматический выпуск из `main` после проверок GitHub. [Зафиксированная приёмка](https://github.com/rome-crypto/PartyUp/pull/62) подтверждает работу опубликованного демо, а не срабатывание автодеплоя; для подтверждения последнего нужен журнал выпусков Render.

В GitHub → Settings → Secrets and variables → Actions → Variables задайте `PARTYUP_URL` — HTTPS-адрес сервиса без `/api`. Запустите Actions → Availability → Run workflow. Расписание [workflow](../.github/workflows/availability.yml) — дважды в час; оно не зависит от слияния. При ошибке падает workflow; уведомления настраиваются в GitHub Actions. Без переменной проверка пропускается.

### Нагрузка и восстановление PostgreSQL

Только на отдельном тестовом запуске Compose с обычными лимитами выполните `python ops/load.py`. Создаются две анкеты. Четыре потока выполняют 60 поисков и проверяют содержимое ответов, затем ожидается 429 с `Retry-After`. Скрипт выводит пропускную способность и p95. Для повторного запуска учитывайте минутный лимит регистрации.

Для копирования нужны `pg_dump`, `pg_restore`, `psql` и `createdb` соответствующей версии, а также доступ к PostgreSQL. В Bash задайте `PGHOST`, `PGPORT`, `PGUSER`, `PGDATABASE`; пароль храните в файле паролей PostgreSQL. Пример для отдельного экземпляра из инструкции Playwright:

```bash
export PGHOST=127.0.0.1 PGPORT=55429 PGUSER=partyup PGDATABASE=partyup_e2e
archive=$(sh ops/postgres.sh backup "$HOME/partyup-backups")
sh ops/postgres.sh restore "$archive" partyup_restored
```

Восстановление требует права создания баз и работает только для нового имени. После него сравните версию миграции и данные с исходной базой. Архив содержит данные пользователей, храните его вне репозитория. В CI проверка Compose создаёт и восстанавливает тестовый архив внутри временного контейнера.

## Git workflow

Основная ветка — main. Для задачи создаётся отдельная ветка feature/<task-name>, изменения предлагаются через Pull Request в main, а слияние выполняется после проверки коллегой. Не отправляйте рабочую ветку в main напрямую.

Для каждой задачи распределите три роли: автор API отвечает за контракт, миграции и серверные тесты; автор интерфейса — за формы, обработку ошибок и браузерный сценарий; проверяющий — за независимое ревью и воспроизведение сценария на общей версии. В Issue согласуйте поля и коды ошибок, приложите ссылки на связанные PR и результаты проверок. Несовместимое изменение держите в черновике до совместной проверки клиента и API. После успешного CI и ревью автор объединяет PR, удаляет рабочую ветку и передаёт следующему участнику номер задачи и актуальный коммит.
