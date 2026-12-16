<p align="center">
  <img width="1774" height="887" alt="изображение" src="https://github.com/user-attachments/assets/d61894f6-b482-49c3-ad94-55eb47aa6d1a" />
</p>

# PartyUp

**Поиск напарника для Dota 2.** Подберите игрока по позиции, MMR, региону и языку. После взаимного лайка вы оба увидите ссылки на Steam и сможете договориться об игре.

[Быстрый старт](#быстрый-старт) · [Документация](docs/README.md) · [HTTP API](docs/api.md) · [Статус MVP](docs/mvp-status.md) · [Дорожная карта](ROADMAP.md)

## Как найти напарника

1. Зарегистрируйтесь по email, укажите дату рождения и примите соглашение. Минимальный возраст — 18 лет. Другим игрокам виден только возраст.
2. Укажите ссылку на профиль Steam, заполните анкету и включите поиск. Медаль рассчитывается по MMR. В поиске можно выбрать диапазон рейтинга и наличие микрофона.
3. Поставьте лайк игроку в поиске. После ответного лайка откройте «Лайки и мэтчи» и перейдите в Steam. Если снять лайк, совпадение исчезнет у обоих.

Игрока можно заблокировать или отправить жалобу. Ответ администратора появится в «Моих жалобах». [Как назначить тестового администратора](docs/development.md#тестовый-администратор).

## Быстрый старт

Нужны Docker и Docker Compose 2.24.4 или новее. Выполняйте команды из корня репозитория.

Если `backend/.env` ещё нет, скопируйте шаблон в PowerShell:

```powershell
Copy-Item backend/.env.example backend/.env
```

В Bash: `cp backend/.env.example backend/.env`.

В `backend/.env` задайте **два разных** значения для `POSTGRES_PASSWORD` и `JWT_SECRET_KEY`. Чтобы получить их, дважды выполните `openssl rand -hex 32`. Затем запустите проект:

```bash
docker compose --env-file backend/.env up --build --wait
```

Откройте [PartyUp](http://127.0.0.1:8080/) и [проверку API](http://127.0.0.1:8080/api/v1/health). Nginx передаёт `/api/` в FastAPI. PostgreSQL и API доступны только внутри сети Compose. Для остановки выполните `docker compose --env-file backend/.env down`. У запуска из корня свой том PostgreSQL.

### Тестовые анкеты

В локальном приложении зарегистрируйте `admin@partyup.test` и создайте анкету. Из корня проекта в Git Bash выполните команду при запущенном Compose.

```bash
docker compose --env-file backend/.env exec -T api python - < backend/seed_demo.py
```

Скрипт создаёт 10 игроков с тестовыми ссылками Steam. Лис, NightWave и Кораблик ставят лайк указанной анкете. Обновите страницу, чтобы увидеть лайки. Права администратора не выдаются. При повторном запуске существующие аккаунты пропускаются, снятые лайки не восстанавливаются.

## Технологии

| Часть | Технологии |
| --- | --- |
| Backend | Python 3.14, FastAPI, Pydantic, SQLAlchemy 2.x async, Alembic |
| Хранение данных | PostgreSQL 17 |
| Аутентификация | JWT, Argon2id |
| Frontend | React 19, TypeScript, Vite, Tailwind CSS 4 |
| Запуск и CI | Docker Compose, GitHub Actions |

## Разработка

Для разработки с Vite используйте [отдельный запуск API и PostgreSQL](backend/README.md). В этом режиме доступны [Swagger UI](http://localhost:8000/docs) и PostgreSQL на `localhost:5433`. У каждого варианта Compose свой том с данными.

С Node.js 22.12+ запустите интерфейс в другом терминале:

```sh
cd frontend
npm ci
npm run dev
```

- [Настройка окружения, проверки и публикация](docs/development.md)
- [Сценарии Playwright и доступность](frontend/e2e/README.md)
- [Архитектура](docs/architecture.md) и [модель данных](docs/data-model.md)

**Команда:** Григорий Антонович Ваганов, Максим Рустамович Мусин, Михаил Антонович Островский.
