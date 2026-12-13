# Вики PartyUp

Короткая навигация по устройству и разработке проекта. Документы описывают фактическое состояние кода в репозитории; при расхождении источником истины остаются backend, frontend и миграции.

## Разделы

- [Архитектура](architecture.md) — устройство модульного монолита и границы текущего frontend.
- [Модель данных](data-model.md) — сущности, связи и миграции PostgreSQL.
- [HTTP API](api.md) — маршруты backend и правила доступа.
- [Разработка и эксплуатация](development.md) — локальный запуск, переменные окружения, проверки и CI.
- [Глоссарий](glossary.md) — согласованные термины предметной области.

## Architecture Decision Records

- [0001 — PostgreSQL-счётчики ограничений запросов](adr/0001-postgres-rate-limit-counters.md)
- [0002 — Нормализация никнейма на границе API](adr/0002-profile-nickname-normalization.md)
- [0003 — Сохранённые предпочтения как фильтры поиска](adr/0003-saved-search-preferences.md)
- [0004 — Конфликт при повторной привязке Steam ID](adr/0004-steam-id-conflicts.md)

## Быстрые ссылки

- Swagger UI после запуска API: http://localhost:8000/docs
- Health check: http://localhost:8000/api/v1/health
- Команды запуска: [README проекта](../README.md)
