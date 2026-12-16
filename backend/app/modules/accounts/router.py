from datetime import datetime
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Response, status
from pydantic import BaseModel, ConfigDict, Field, SecretStr
from sqlalchemy.ext.asyncio import AsyncSession
from starlette.concurrency import run_in_threadpool

from app.core.config import settings
from app.core.security import verify_password
from app.db.session import get_db
from app.modules.abuse.services import enforce_rate_limit
from app.modules.accounts.models import User
from app.modules.auth.dependencies import get_current_user

router = APIRouter(prefix="/accounts", tags=["Accounts"])


class AccountRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    email: str
    role: str
    is_active: bool
    is_verified: bool
    created_at: datetime


@router.get("/me", response_model=AccountRead)
async def read_account(user: User = Depends(get_current_user)) -> User:
    return user


class DeleteAccount(BaseModel):
    password: SecretStr = Field(min_length=1, max_length=128)


@router.delete("/me", status_code=status.HTTP_204_NO_CONTENT)
async def delete_account(
    payload: DeleteAccount,
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db),
) -> Response:
    await enforce_rate_limit(
        session, scope="account-delete", subject=str(user.id), limit=settings.limits.failed_pair
    )
    password = payload.password.get_secret_value()
    if not await run_in_threadpool(verify_password, password, user.password_hash):
        raise HTTPException(status_code=403, detail="Invalid password")
    await session.delete(user)
    await session.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
