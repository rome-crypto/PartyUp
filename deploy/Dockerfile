FROM node:22-bookworm-slim AS build
WORKDIR /site
COPY frontend/package*.json ./
RUN npm ci
COPY frontend/ ./
ENV VITE_API_URL=/api/v1
RUN npm run build

FROM python:3.14-slim
WORKDIR /app
COPY backend/pyproject.toml ./
RUN pip install --no-cache-dir . tzdata
COPY backend/app ./app
COPY backend/migrations ./migrations
COPY backend/alembic.ini deploy/site_app.py deploy/start.sh ./
COPY --from=build /site/dist ./dist
USER 10001
CMD ["sh", "start.sh"]
