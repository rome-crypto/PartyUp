import hashlib
import hmac
import time
from datetime import timedelta
from math import ceil
from threading import Lock

from fastapi import HTTPException
from sqlalchemy import case, delete, func
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.modules.abuse.models import RateLimitCounter

_CLEANUP_INTERVAL_SECONDS = 3600
_COUNTER_RETENTION = timedelta(days=2)
_cleanup_lock = Lock()
_last_cleanup_at = 0.0


def _subject_hash(scope: str, subject: str) -> str:
    secret = settings.jwt_secret_key
    if not secret:
        raise RuntimeError("JWT_SECRET_KEY must be configured for request rate limiting")
    key = hmac.new(secret.encode(), b"partyup:rate-limit-key:v1", hashlib.sha256).digest()
    value = f"{scope}:{subject}".encode()
    return hmac.new(key, value, hashlib.sha256).hexdigest()


def _reserve_cleanup() -> bool:
    global _last_cleanup_at
    now = time.monotonic()
    with _cleanup_lock:
        if now - _last_cleanup_at < _CLEANUP_INTERVAL_SECONDS:
            return False
        _last_cleanup_at = now
        return True


def _build_upsert_statement(scope: str, subject_hash: str, limit: int, window_seconds: int):
    database_now = func.clock_timestamp()
    window_start = func.to_timestamp(
        func.floor(func.extract("epoch", database_now) / window_seconds) * window_seconds
    )
    insert_statement = insert(RateLimitCounter).values(
        scope=scope,
        subject_hash=subject_hash,
        window_start=window_start,
        hits=1,
        updated_at=func.clock_timestamp(),
    )
    excluded = insert_statement.excluded
    new_window = RateLimitCounter.window_start < excluded.window_start
    return insert_statement.on_conflict_do_update(
        index_elements=[RateLimitCounter.scope, RateLimitCounter.subject_hash],
        set_={
            "window_start": case(
                (new_window, excluded.window_start),
                else_=RateLimitCounter.window_start,
            ),
            "hits": case(
                (new_window, 1),
                else_=func.least(RateLimitCounter.hits + 1, limit + 1),
            ),
            "updated_at": func.clock_timestamp(),
        },
    ).returning(
        RateLimitCounter.window_start,
        RateLimitCounter.hits,
        func.clock_timestamp().label("checked_at"),
    )


async def enforce_rate_limit(
    session: AsyncSession, *, scope: str, subject: str, limit: int, window: timedelta
) -> None:
    """Commit one PostgreSQL attempt before continuing the request's business transaction."""
    if limit < 1 or window.total_seconds() < 1:
        raise ValueError("Rate limit and window must be positive")
    window_seconds = int(window.total_seconds())
    subject_hash = _subject_hash(scope, subject)

    if _reserve_cleanup():
        await session.execute(
            delete(RateLimitCounter).where(
                RateLimitCounter.updated_at < func.clock_timestamp() - _COUNTER_RETENTION
            )
        )

    statement = _build_upsert_statement(scope, subject_hash, limit, window_seconds)
    row = (await session.execute(statement)).one()
    await session.commit()

    if row.hits > limit:
        reset_at = row.window_start + window
        retry_after = max(1, ceil((reset_at - row.checked_at).total_seconds()))
        raise HTTPException(
            status_code=429,
            detail="Request rate limit exceeded",
            headers={"Retry-After": str(retry_after)},
        )
