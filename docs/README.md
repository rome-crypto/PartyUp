# Вики PartyUp

Короткая навигация по устройству и разработке проекта. Документы описывают фактическое состояние кода в репозитории; при расхождении источником истины остаются backend, frontend и миграции.

## Разделы

- [Архитектура](architecture.md) — устройство модульного монолита и границы текущего frontend.
- [Модель данных](data-model.md) — сущности, связи и миграции PostgreSQL.
- [HTTP API](api.md) — маршруты backend и правила доступа.
- [Интеграция frontend](frontend-integration.md) — экраны, запросы и преобразование данных API.
- [Безопасность](security.md) — пароли, JWT-сессии, приватность и ограничения запросов.
- [Разработка и эксплуатация](development.md) — локальный запуск, переменные окружения, проверки и CI.
- [Статус MVP](mvp-status.md) — проверки в основной ветке и история локальных запусков.
- [Дорожная карта](../ROADMAP.md) — текущее состояние задач и рекомендуемый порядок разработки.
- [Глоссарий](../GLOSSARY.md) — согласованные термины предметной области.

## Architecture Decision Records

- [0001 — PostgreSQL-счётчики ограничений запросов](adr/0001-postgres-rate-limit-counters.md)
- [0002 — Нормализация никнейма на границе API](adr/0002-profile-nickname-normalization.md)
- [0003 — Сохранённые предпочтения как фильтры поиска](adr/0003-saved-search-preferences.md)
- [0004 — Конфликт при повторной привязке Steam ID](adr/0004-steam-id-conflicts.md)
- [0005 — Приватность предпочтений поиска](adr/0005-private-search-preferences.md)
- [0006 — Доступ к Steam ID после мэтча](adr/0006-steam-id-visibility.md)
- [0007 — PyJWT для access token](adr/0007-pyjwt-for-access-tokens.md)
- [0009 — Индексы запросов мэтчей](adr/0009-chat-and-match-query-indexes.md)
- [0011 — Скользящие лимиты и проверка риска входа](adr/0011-strict-sliding-window-abuse-controls.md)
- [0012 — Границы учебного MVP и удаление данных](adr/0012-educational-mvp.md)

## Быстрые ссылки

- Swagger UI после запуска API: http://localhost:8000/docs
- Health check: http://localhost:8000/api/v1/health
- Команды запуска: [README проекта](../README.md)
