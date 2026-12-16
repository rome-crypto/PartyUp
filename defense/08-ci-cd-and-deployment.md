# CI/CD и развёртывание

[Оглавление защиты](README.md) · [Таблица workflows и окружения](../docs/development.md#ci) · [Результаты проверок](../docs/mvp-status.md) · [Render](https://partyup-demo.onrender.com/)

**CI** проверяет совместимость изменений. **CD** доставляет или автоматически развёртывает прошедшую проверки версию. GitHub Actions выполняет проверки; конфигурация выпуска находится в [Blueprint Render](../render.yaml).

| Что открыть | Что объяснить |
| --- | --- |
| [Backend CI](../.github/workflows/backend-ci.yml) | Python 3.14, PostgreSQL 17, `ruff check`, `ruff format --check`, `alembic upgrade head`, `pytest -v` и smoke backend Compose. Применение миграций проверяет чистую схему; `alembic check` указан в истории локальных проверок. |
| [Frontend CI](../.github/workflows/frontend-ci.yml) | `npm ci` по lockfile, проверка типов и production build. Фильтр путей объясняет отсутствие нового запуска на документационном коммите. |
| [Playwright](../.github/workflows/playwright.yml) | Отдельная БД на тестовый запуск; Chrome, Firefox и Edge. Локальный `test:a11y` этим workflow не запускается. |
| [Compose](../.github/workflows/compose.yml) | Запуск всего стека и проверка страницы/API; короткая нагрузочная проверка и восстановление тестовой копии БД. |
| [Availability](../.github/workflows/availability.yml) | Внешний HTTPS ping страницы и health; ручной запуск или расписание, только при заданной `PARTYUP_URL`. Публичных запусков при проверке истории не найдено. |

```mermaid
flowchart LR
    C[Коммит и PR] --> CI[Проверки GitHub Actions]
    CI --> M[Слияние в main]
    M --> T[Render: checksPass по Blueprint]
    M --> H[Render: ручной выпуск при необходимости]
    T --> I[Сборка образа]
    H --> I
    I --> A[Alembic и запуск веб-сервиса]
    A --> P[Health check опубликованной версии]
```

Автоматический путь на схеме — конфигурация. [PR #62](https://github.com/rome-crypto/PartyUp/pull/62) подтверждает приёмку опубликованного демо (регистрация, анкета и повторный вход). Доступность HTML и health проверена отдельно, но история автоматических выпусков в Render не подтверждена. Для доказательства CD Михаил открывает **Events / Deploys**, показывает успешное событие, его триггер и SHA; если подтверждения нет, говорит о ручной приёмке и настроенном триггере.

**Окружения.** [Корневой Compose](../compose.yaml) объединяет SPA/Nginx, API и PostgreSQL; [backend Compose](../backend/compose.yaml) нужен для отдельного Vite и Swagger. На Render [многостадийный Dockerfile](../deploy/Dockerfile) собирает SPA, [start.sh](../deploy/start.sh) применяет миграции, а один веб-процесс обслуживает API и файлы. Health здесь проверяет ответ процесса, без самостоятельного SQL-запроса.

**Секреты.** Локально — отдельный игнорируемый `.env`, в CI — эфемерные тестовые значения, на Render — сгенерированный JWT-секрет и переданная Blueprint строка БД. `VITE_API_URL` — публичный адрес, а не секрет. Открывать на защите конфигурацию и журнал выпуска, не страницу значений переменных.
