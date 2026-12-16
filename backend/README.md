# Backend

[README проекта](../README.md) · [Вики проекта](../docs/README.md) · [HTTP API](../docs/api.md)

## Local API and PostgreSQL

1. Copy .env.example to .env and set POSTGRES_PASSWORD and JWT_SECRET_KEY to separate random values. The template intentionally leaves both blank; Compose will fail until they are set. `openssl rand -hex 32` generates a suitable value for each.
2. From this directory, run `docker compose --env-file .env up --build`.
3. Open `http://localhost:8000/docs` for the API reference and `http://localhost:8000/api/v1/health` for the health check.

The API container applies Alembic migrations before starting. PostgreSQL is published only on the local loopback interface and is stored in the postgres_data Docker volume. To stop the services, run docker compose down; to remove the local database volume as well, use docker compose down -v.

For local checks with Python 3.14, install the package with development dependencies using `pip install -e ".[dev]"`, configure a separate test database and `JWT_SECRET_KEY` as described in [the test setup](../docs/development.md#backend-проверки), then run `alembic upgrade head`, `ruff check .`, `ruff format --check .`, and `pytest -v` from this directory.

`JWT_SECRET_KEY` is required in every mode (at least 32 characters). Never reuse a secret between environments.
