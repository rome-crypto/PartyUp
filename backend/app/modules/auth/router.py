from datetime import UTC, datetime, timedelta

from fastapi import APIRouter, Depends, HTTPException, Request, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.security import (
    create_access_token,
    decode_access_token,
    hash_password,
    verify_password,
)
from app.db.session import get_db
from app.modules.abuse.services import enforce_rate_limit
from app.modules.accounts.models import TokenSession, User
from app.modules.auth.dependencies import get_current_user

router = APIRouter(prefix="/auth", tags=["Authentication"])
bearer = HTTPBearer(auto_error=False)


class Credentials(BaseModel):
    email: str = Field(pattern=r"^[^\s@]+@[^\s@]+\.[^\s@]+$", max_length=320)
    password: str = Field(min_length=8, max_length=128)


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    expires_in: int


@router.post("/register", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
async def register(
    payload: Credentials,
    request: Request,
    session: AsyncSession = Depends(get_db),
) -> TokenResponse:
    from app.core.config import settings

    client_ip = request.client.host if request.client is not None else "unknown"
    await enforce_rate_limit(
        session,
        scope="auth-register-ip",
        subject=client_ip,
        limit=5,
        window=timedelta(minutes=10),
    )
    email = str(payload.email).strip().lower()
    if await session.scalar(select(User.id).where(User.email == email)) is not None:
        raise HTTPException(status_code=409, detail="Email is already registered")
    user = User(email=email, password_hash=hash_password(payload.password))
    session.add(user)
    try:
        await session.flush()
        token_session = TokenSession(
            user_id=user.id,
            expires_at=datetime.now(UTC) + timedelta(minutes=settings.access_token_minutes),
        )
        session.add(token_session)
        await session.commit()
    except IntegrityError as exc:
        await session.rollback()
        raise HTTPException(status_code=409, detail="Email is already registered") from exc
    await session.refresh(user)
    return TokenResponse(
        access_token=create_access_token(user.id, token_session.jti, token_session.expires_at),
        expires_in=settings.access_token_minutes * 60,
    )


@router.post("/login", response_model=TokenResponse)
async def login(
    payload: Credentials,
    request: Request,
    session: AsyncSession = Depends(get_db),
) -> TokenResponse:
    from app.core.config import settings

    client_ip = request.client.host if request.client is not None else "unknown"
    await enforce_rate_limit(
        session,
        scope="auth-login-ip",
        subject=client_ip,
        limit=10,
        window=timedelta(minutes=1),
    )
    email = str(payload.email).strip().lower()
    await enforce_rate_limit(
        session,
        scope="auth-login-email-ip",
        subject=f"{email}:{client_ip}",
        limit=20,
        window=timedelta(minutes=15),
    )
    user = await session.scalar(select(User).where(User.email == email))
    if (
        user is None
        or not user.is_active
        or not verify_password(payload.password, user.password_hash)
    ):
        raise HTTPException(
            status_code=401,
            detail="Invalid email or password",
            headers={"WWW-Authenticate": "Bearer"},
        )
    token_session = TokenSession(
        user_id=user.id,
        expires_at=datetime.now(UTC) + timedelta(minutes=settings.access_token_minutes),
    )
    session.add(token_session)
    await session.commit()
    return TokenResponse(
        access_token=create_access_token(user.id, token_session.jti, token_session.expires_at),
        expires_in=settings.access_token_minutes * 60,
    )


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
async def logout(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer),
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db),
) -> None:
    if credentials is None:
        raise HTTPException(status_code=401, detail="Authentication required")
    token_user_id, jti = decode_access_token(credentials.credentials)
    if token_user_id != user.id:
        raise HTTPException(status_code=401, detail="Invalid token")
    token_session = await session.get(TokenSession, jti)
    if token_session is not None and token_session.revoked_at is None:
        token_session.revoked_at = datetime.now(UTC)
        await session.commit()
