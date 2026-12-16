from datetime import UTC, date, datetime, timedelta
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Request, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import BaseModel, Field, StrictBool, field_validator
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession
from starlette.concurrency import run_in_threadpool

from app.core.config import settings
from app.core.security import (
    create_access_token,
    decode_access_token,
    hash_password,
    verify_password,
)
from app.db.session import get_db
from app.modules.abuse.challenge import Proof, ProofRequired, require_proof
from app.modules.abuse.services import check_window, enforce_rate_limit, lock_counter
from app.modules.accounts.age import age_in_moscow
from app.modules.accounts.models import TokenSession, User
from app.modules.auth.dependencies import get_current_user

router = APIRouter(prefix="/auth", tags=["Authentication"])
bearer = HTTPBearer(auto_error=False)


class Credentials(BaseModel):
    email: str = Field(pattern=r"^[^\s@]+@[^\s@]+\.[^\s@]+$", max_length=320)
    password: str = Field(min_length=8, max_length=128)


class Registration(Credentials):
    password: str = Field(min_length=15, max_length=128)
    birth_date: date
    terms_version: Literal["1.0"]
    terms_accepted: StrictBool

    @field_validator("birth_date", mode="before")
    @classmethod
    def validate_birth_date(cls, value: object) -> date:
        if not isinstance(value, str):
            raise ValueError("Expected YYYY-MM-DD")
        birthday = date.fromisoformat(value)
        if birthday.isoformat() != value:
            raise ValueError("Expected YYYY-MM-DD")
        if not 18 <= age_in_moscow(birthday) <= 120:
            raise ValueError("Age must be between 18 and 120")
        return birthday

    @field_validator("terms_accepted")
    @classmethod
    def require_consent(cls, value: bool) -> bool:
        if not value:
            raise ValueError("Terms must be accepted")
        return value


class LoginCredentials(Credentials):
    proof: Proof | None = None


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    expires_in: int


@router.post(
    "/register",
    response_model=TokenResponse,
    status_code=status.HTTP_201_CREATED,
    responses={409: {"description": "Email уже зарегистрирован"}},
)
async def register(
    payload: Registration,
    request: Request,
    session: AsyncSession = Depends(get_db),
) -> TokenResponse:
    client_ip = request.client.host if request.client is not None else "unknown"
    await enforce_rate_limit(
        session,
        scope="auth-register-ip",
        subject=client_ip,
        limit=settings.limits.registration,
        window=timedelta(minutes=10),
    )
    email = str(payload.email).strip().lower()
    if await session.scalar(select(User.id).where(User.email == email)) is not None:
        raise HTTPException(status_code=409, detail="Email is already registered")
    user = User(
        email=email,
        password_hash=hash_password(payload.password),
        birth_date=payload.birth_date,
        terms_version=payload.terms_version,
        terms_accepted_at=datetime.now(UTC),
    )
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


_dummy_hash = hash_password("invalid-account-placeholder")


@router.post(
    "/login",
    response_model=TokenResponse,
    responses={
        401: {"description": "Неверный email или пароль"},
        403: {
            "model": ProofRequired,
            "description": "Повторите вход с proof: SHA-256 от challenge:nonce в UTF-8 "
            "должен начинаться с bits нулевых битов.",
        },
    },
)
async def login(
    payload: LoginCredentials,
    request: Request,
    session: AsyncSession = Depends(get_db),
) -> TokenResponse:
    client_ip = request.client.host if request.client is not None else "unknown"
    await enforce_rate_limit(
        session,
        scope="auth-login-ip",
        subject=client_ip,
        limit=settings.limits.login,
        window=timedelta(minutes=1),
    )
    email = str(payload.email).strip().lower()
    # Сначала всегда блокируем email, затем пару. До результата проверки пароля
    # другая попытка по этому email не сможет пройти по старому значению риска.
    risk = await lock_counter(session, "auth-login-email", email)
    pair = await lock_counter(session, "auth-login-email-ip", f"{email}:{client_ip}")
    now = await session.scalar(select(func.clock_timestamp()))
    window = timedelta(minutes=15)
    check_window(pair, now, window, settings.limits.failed_pair)
    errors = [at for at in risk.attempts if at > now - window]
    threshold = settings.limits.challenge
    if len(errors) >= threshold:
        require_proof(payload.proof, pair.subject_hash, errors[-1], now, len(errors) - threshold)
    user = await session.scalar(select(User).where(User.email == email))
    password_hash = user.password_hash if user else _dummy_hash
    valid = await run_in_threadpool(verify_password, payload.password, password_hash)
    if user is None or not user.is_active or not valid:
        failed_at = await session.scalar(select(func.clock_timestamp()))
        pair.attempts = [*pair.attempts, failed_at]
        risk.attempts = [*errors, failed_at][-(threshold + 6) :]
        risk.expires_at = pair.expires_at = failed_at + window
        await session.commit()
        raise HTTPException(
            status_code=401,
            detail="Invalid email or password",
            headers={"WWW-Authenticate": "Bearer"},
        )
    await session.delete(risk)
    if not pair.attempts:
        await session.delete(pair)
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
