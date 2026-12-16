# Роли и подтверждённый вклад

[Оглавление защиты](README.md) · [Зоны ответственности](../README.md#команда-и-зоны-ответственности) · [Процесс](07-development-process.md)

Роли из README описывают рабочую ответственность. Ниже — проверяемые примеры из истории `main` и GitHub PR. Отображаемые имена Git могут различаться; привязка приведена по автору PR и связанным коммитам. Коммиты слияния не считаются авторством всех изменений.

| Участник | Примеры реализации и доказательства | Что открыть |
| --- | --- | --- |
| Григорий (`rome-crypto`) — Tech Lead & Backend Developer | [#8: модель БД](https://github.com/rome-crypto/PartyUp/pull/8), [#12: backend MVP](https://github.com/rome-crypto/PartyUp/pull/12), [#21: окна и тесты](https://github.com/rome-crypto/PartyUp/pull/21), [#32: контракт и ADR](https://github.com/rome-crypto/PartyUp/pull/32), [#44: модерация](https://github.com/rome-crypto/PartyUp/pull/44), [#49: проверка ошибок и оптимизация](https://github.com/rome-crypto/PartyUp/pull/49). Начальная настройка Backend CI — [`9a93428`](https://github.com/rome-crypto/PartyUp/commit/9a93428). | [ADR-0012](../docs/adr/0012-educational-mvp.md), [обработчик мэтчей](../backend/app/modules/matches/router.py), [интеграционный тест](../backend/tests/test_mvp_flow.py). |
| Максим (`musin-mr`) — Frontend Developer | [#33: HTTP-клиент](https://github.com/rome-crypto/PartyUp/pull/33), [#39: серверный поиск](https://github.com/rome-crypto/PartyUp/pull/39) и [`62373e4`](https://github.com/rome-crypto/PartyUp/commit/62373e4), [#40: браузерные сценарии](https://github.com/rome-crypto/PartyUp/pull/40), [#46: формы 18+ и удаление](https://github.com/rome-crypto/PartyUp/pull/46), [#50: адаптивность](https://github.com/rome-crypto/PartyUp/pull/50). [#7](https://github.com/rome-crypto/PartyUp/pull/7) подтверждает участие во внедрении AGENTS.md и skills. | [Экран поиска](../frontend/src/pages/DiscoveryPage.tsx), [HTTP-клиент](../frontend/src/shared/api/client.ts), [a11y-тест](../frontend/accessibility/interface.spec.js). |
| Михаил (`Misha13524`) — DevOps & QA Engineer | [#53: инфраструктура и QA](https://github.com/rome-crypto/PartyUp/pull/53): [`7036aa0`](https://github.com/rome-crypto/PartyUp/commit/7036aa0) — Compose и Render, [`79bfcea`](https://github.com/rome-crypto/PartyUp/commit/79bfcea) — браузерная матрица, [`5ec0b7b`](https://github.com/rome-crypto/PartyUp/commit/5ec0b7b) — нагрузка, восстановление, доступность. [#62](https://github.com/rome-crypto/PartyUp/pull/62) и [`51c17f0`](https://github.com/rome-crypto/PartyUp/commit/51c17f0) — отчёт о проверке демо. | [Blueprint](../render.yaml), [Compose workflow](../.github/workflows/compose.yml), [Playwright workflow](../.github/workflows/playwright.yml), [запись приёмки](../ROADMAP.md#9-инфраструктура-демонстрации--55-100). |

Таблица не претендует на весь вклад. Для отдельных ревью, ручных регрессий, дефектов и эксплуатации показывайте конкретные записи, если они есть. Наличие ответственности за QA или лидерство команды само по себе не подтверждает каждое действие.

## Как показать GitHub Insights

1. Открыть [репозиторий](https://github.com/rome-crypto/PartyUp) → **Insights → Contributors** ([прямая ссылка](https://github.com/rome-crypto/PartyUp/graphs/contributors)). Показать период работы и профили, если GitHub построил график.
2. Перейти в **Pull requests** → **Closed**; для каждого участника открыть PR из таблицы, затем **Commits**, **Files changed** и **Checks**. На одном примере пояснить, какое поведение изменилось.
3. Если график медленно загружается или не связывает автора, показать PR и локально `git log --no-merges origin/main -- <путь>` и `git show --stat <SHA>`. Количество коммитов и строк не показывает сложность, совместное проектирование и приёмку.
