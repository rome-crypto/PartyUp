# MVP implementation status

Updated: 2026-12-10

This checklist records implementation separately from verification. A feature is not `DONE` until its checks have run successfully.

| Area | Status | Evidence and remaining work |
| --- | --- | --- |
| Authentication, sessions, profiles, preferences, discovery, likes, matches, chat, blocks, reports, account deletion | REVIEW | Backend modules and PostgreSQL models are implemented. Auth, likes, reports, and chat use shared PostgreSQL rate limits. Eleven tests collect; PostgreSQL-backed scenarios need a fresh-database run. |
| PostgreSQL schema and migrations | REVIEW | Alembic migrations and PostgreSQL 17 configuration exist, including shared rate-limit counters. Compose configuration parses; apply migrations to a fresh database and run the test suite. |
| Docker Compose and CI | REVIEW | Backend CI runs migrations, tests, and a Compose health smoke check. Compose configuration parses; the container smoke check has not run from this worktree. |
| Frontend integration with the API | BLOCKED | Frontend remains a local demo. The current task instruction is to leave frontend untouched. |
| Local end-to-end verification | BLOCKED | Docker Engine is unavailable and PostgreSQL is not listening on ports 5432 or 5433 in this environment; pytest reports a connection error at `127.0.0.1:5432`. |
| Merge to `main` | BLOCKED | The remote branch is protected and requires colleague review through the existing pull request before merge. |

## Completed local checks

- `ruff check --no-cache .`
- `ruff format --check --no-cache .`
- Python syntax compilation for the changed backend modules and integration test
- `docker compose --env-file .env.example config --quiet` with disposable environment secrets
- `git diff --check`
- `pytest --collect-only -q -p no:cacheprovider` — eleven tests collect
- `pytest -q -p no:cacheprovider tests/test_rate_limits.py -k 'subjects_are_hashed or atomic_postgres_upsert'` — two database-independent rate-limit tests pass
- Database-independent API/model/rate-limit tests — seven passed; four PostgreSQL-backed scenarios were excluded because no local database is running

The PostgreSQL-backed suite fails at connection setup because no local database is running. These checks do not replace a fresh PostgreSQL integration run or the GitHub Actions result.
