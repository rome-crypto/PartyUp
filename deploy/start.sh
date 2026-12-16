set -eu
export DATABASE_URL="postgresql+asyncpg://${RENDER_DB_URL#*://}"
export FRONTEND_URL="${RENDER_EXTERNAL_URL:?}"
alembic upgrade head
exec uvicorn site_app:app --no-proxy-headers --host 0.0.0.0 --port "${PORT:-10000}"
