# MVP implementation status

Updated: 2026-12-13

## Merged baseline

The current `origin/main` baseline is `d0b6a2f` (PR #18). Both [Backend CI](https://github.com/rome-crypto/PartyUp/actions/runs/48988307291) and [Frontend CI](https://github.com/rome-crypto/PartyUp/actions/runs/48988307295) completed successfully for this commit.

| Area | Status | Evidence and remaining work |
| --- | --- | --- |
| Backend API: accounts, authentication, profiles, discovery, likes, matches, chat and moderation | DONE | Modules are wired under `/api/v1`; the backend CI run applied migrations and passed the PostgreSQL-backed suite. |
| PostgreSQL schema and migrations | DONE | Alembic migrations run in backend CI against PostgreSQL 17. Account and interaction data are stored in PostgreSQL. |
| Backend CI and Compose smoke check | DONE | The post-merge workflow passed lint, format, migrations, tests and API health smoke check. |
| Frontend integration with the API | BLOCKED | The frontend remains a demo with an empty API client and local-only state. The read-only audit and field mapping are in [frontend integration readiness](frontend-integration.md); wiring still requires an authorized frontend task. |
| End-to-end journey through the browser UI | BLOCKED | The UI does not yet call the backend, so the complete user journey is currently verified through backend API tests only. |

## Current feature branch (not merged into `main`)

| Change | Status | Verification |
| --- | --- | --- |
| Normalize profile nicknames, apply saved discovery preferences and handle duplicate Steam IDs | DONE | Ruff lint/format passed; `alembic upgrade head` succeeded from an empty PostgreSQL 17 database, all 18 backend tests passed, and the full Compose stack became healthy with `/api/v1/health` returning `{"status":"ok"}`. [Feature-branch CI run 49065179962](https://github.com/rome-crypto/PartyUp/actions/runs/49065179962) succeeded for commit `efe8da5`. |
| Update API, data model, glossary and ADR documentation | DONE | API behavior, migration history, glossary and ADRs 0002–0004 describe nickname validation, saved-filter precedence, microphone capability and Steam ID conflicts. |

## Current backend hardening

| Change | Status | Verification |
| --- | --- | --- |
| Keep search preferences private, limit Steam ID to owner/matches, validate JWT through PyJWT, stabilize chat cursors and index chat/match queries | DONE | Ruff lint/format pass; Alembic upgrade, including migration `ca481f7592bd`, ran against a fresh PostgreSQL 17 database; all 22 backend tests pass, including privacy, JWT, index metadata and equal-timestamp pagination cases. The Docker Compose API build started successfully and `/api/v1/health` returned `{"status":"ok"}`. The only test warning is the existing Starlette TestClient/httpx deprecation. [Feature-branch Backend CI run 49070396942](https://github.com/rome-crypto/PartyUp/actions/runs/49070396942) succeeded for commit `ee77b3d`. |

## Frontend integration readiness (feature branch)

| Change | Status | Verification |
| --- | --- | --- |
| Audit the current SPA without changing `frontend/`; document screen-to-API mapping and gaps | DONE | Read-only audit found local demo state and an empty API client. See [frontend integration readiness](frontend-integration.md). |
| Align backend profile access, search sorting, pending-like lists, and nickname length with frontend needs | DONE | `ruff check .`, `ruff format --check .`, Alembic upgrade from a fresh PostgreSQL 17 database, and all 24 backend tests passed. One existing Starlette/httpx deprecation warning remains. |
| Decide unlike behavior for mutual matches | BLOCKED | No `DELETE /matches/likes/{profile_id}` route has been added. Match deletion cascades to chat messages; unlike semantics remain unresolved. |
## Product limitations

- Frontend registration, search, likes and messaging are not connected to the backend API.
- Removing a like is not yet available through the API; match/message deletion behavior needs a product decision.

- Email verification and Steam sign-in are not implemented.
- Chat uses HTTP requests; real-time delivery and WebSockets are not implemented.
- The backend API is available independently through Swagger at `/docs` when the service is running.
