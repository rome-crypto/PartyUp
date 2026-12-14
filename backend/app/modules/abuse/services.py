import hashlib
import hmac
import logging
import time
from datetime import datetime, timedelta
from math import ceil
from threading import Lock

from fastapi import HTTPException
from sqlalchemy import delete, func, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.modules.abuse.models import RateLimitCounter

logger = logging.getLogger(__name__)
_CLEANUP_INTERVAL_SECONDS = 60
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


async def cleanup_expired(session: AsyncSession) -> None:
    await session.execute(
        delete(RateLimitCounter).where(RateLimitCounter.expires_at <= func.statement_timestamp())
    )


async def lock_counter(session: AsyncSession, scope: str, subject: str) -> RateLimitCounter:
    key = _subject_hash(scope, subject)
    # Очистка может удалить старую строку между INSERT и SELECT. Тогда создаём её заново.
    while True:
        await session.execute(
            insert(RateLimitCounter)
            .values(scope=scope, subject_hash=key, attempts=[], expires_at=func.clock_timestamp())
            .on_conflict_do_nothing()
        )
        counter = await session.get(RateLimitCounter, (scope, key), with_for_update=True)
        if counter is not None:
            return counter


def check_window(counter: RateLimitCounter, now: datetime, window: timedelta, limit: int) -> None:
    counter.attempts = [at for at in counter.attempts if at > now - window]
    if len(counter.attempts) >= limit:
        # При снижении порога может понадобиться дождаться истечения нескольких меток.
        reset_at = counter.attempts[-limit] + window
        logger.warning("rate_limit scope=%s", counter.scope)
        raise HTTPException(
            status_code=429,
            detail="Request rate limit exceeded",
            headers={"Retry-After": str(max(1, ceil((reset_at - now).total_seconds())))},
        )


async def enforce_rate_limit(
    session: AsyncSession,
    *,
    scope: str,
    subject: str,
    limit: int,
    window: timedelta = timedelta(minutes=1),
) -> None:
    """Вызывать до изменений бизнес-данных: принятый запрос фиксируется сразу."""
    if _reserve_cleanup():
        await cleanup_expired(session)
        await session.commit()
    counter = await lock_counter(session, scope, subject)
    now = await session.scalar(select(func.clock_timestamp()))
    check_window(counter, now, window, limit)
    counter.attempts = [*counter.attempts, now]
    counter.expires_at = now + window
    await session.commit()
