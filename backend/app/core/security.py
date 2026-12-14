from __future__ import annotations

import time
from datetime import UTC, datetime
from uuid import UUID

import jwt
from argon2 import PasswordHasher
from argon2.exceptions import VerifyMismatchError
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jwt.exceptions import InvalidTokenError
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.db.session import get_db
from app.modules.abuse.services import enforce_rate_limit
from app.modules.accounts.models import TokenSession, User

_hasher = PasswordHasher()
_bearer = HTTPBearer(auto_error=False)


def hash_password(password: str) -> str:
    return _hasher.hash(password)


def verify_password(password: str, password_hash: str) -> bool:
    try:
        return _hasher.verify(password_hash, password)
    except VerifyMismatchError:
        return False


def create_access_token(user_id: UUID, jti: UUID, expires_at: datetime) -> str:
    return jwt.encode(
        {
            "sub": str(user_id),
            "jti": str(jti),
            "iat": int(time.time()),
            "exp": int(expires_at.timestamp()),
        },
        settings.jwt_secret_key or "",
        algorithm="HS256",
    )


def decode_access_token(token: str) -> tuple[UUID, UUID]:
    try:
        data = jwt.decode(
            token,
            settings.jwt_secret_key or "",
            algorithms=["HS256"],
            options={"require": ["sub", "jti", "iat", "exp"]},
        )
        subject = data["sub"]
        token_id = data["jti"]
        if not isinstance(subject, str) or not isinstance(token_id, str):
            raise InvalidTokenError("sub and jti must be strings")
        return UUID(subject), UUID(token_id)
    except (InvalidTokenError, ValueError, TypeError) as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired token",
            headers={"WWW-Authenticate": "Bearer"},
        ) from exc


async def current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(_bearer),
    session: AsyncSession = Depends(get_db),
) -> User:
    if credentials is None:
        raise HTTPException(
            status_code=401,
            detail="Authentication required",
            headers={"WWW-Authenticate": "Bearer"},
        )
    user_id, jti = decode_access_token(credentials.credentials)
    token_session = await session.get(TokenSession, jti)
    if (
        token_session is None
        or token_session.user_id != user_id
        or token_session.revoked_at is not None
    ):
        raise HTTPException(
            status_code=401,
            detail="Invalid or revoked token",
            headers={"WWW-Authenticate": "Bearer"},
        )
    if token_session.expires_at <= datetime.now(UTC):
        raise HTTPException(
            status_code=401, detail="Expired token", headers={"WWW-Authenticate": "Bearer"}
        )
    user = await session.scalar(select(User).where(User.id == user_id, User.is_active.is_(True)))
    if user is None:
        raise HTTPException(
            status_code=401,
            detail="Invalid or inactive account",
            headers={"WWW-Authenticate": "Bearer"},
        )
    await enforce_rate_limit(
        session, scope="account", subject=str(user.id), limit=settings.limits.account
    )
    return user
