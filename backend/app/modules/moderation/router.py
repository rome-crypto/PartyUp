from datetime import datetime, timedelta
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field, field_validator
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.db.session import get_db
from app.modules.abuse.services import enforce_rate_limit
from app.modules.accounts.models import User
from app.modules.auth.dependencies import get_current_user
from app.modules.profiles.models import PlayerBlock, PlayerProfile, PlayerReport

router = APIRouter(tags=["Moderation"])


class ReportCreate(BaseModel):
    profile_id: UUID
    reason: str = Field(min_length=3, max_length=1000)

    @field_validator("reason")
    @classmethod
    def reason_not_blank(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Report reason cannot be blank")
        return value


class ReportRead(BaseModel):
    id: UUID
    reported_profile_id: UUID
    reason: str
    status: str
    created_at: datetime


async def _profile(session: AsyncSession, user: User) -> PlayerProfile:
    profile = await session.scalar(select(PlayerProfile).where(PlayerProfile.user_id == user.id))
    if profile is None:
        raise HTTPException(status_code=409, detail="Create your player profile first")
    return profile


@router.put("/blocks/{profile_id}", status_code=status.HTTP_204_NO_CONTENT)
async def block_profile(
    profile_id: UUID,
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db),
) -> None:
    await enforce_rate_limit(
        session, scope="blocks", subject=str(user.id), limit=settings.limits.blocks
    )
    actor = await _profile(session, user)
    if actor.id == profile_id:
        raise HTTPException(status_code=422, detail="You cannot block your own profile")
    target_exists = await session.scalar(
        select(PlayerProfile.id).where(PlayerProfile.id == profile_id)
    )
    if target_exists is None:
        raise HTTPException(status_code=404, detail="Player profile not found")
    existing = await session.scalar(
        select(PlayerBlock.id).where(
            PlayerBlock.blocker_profile_id == actor.id,
            PlayerBlock.blocked_profile_id == profile_id,
        )
    )
    if existing is None:
        session.add(PlayerBlock(blocker_profile_id=actor.id, blocked_profile_id=profile_id))
        await session.commit()


@router.delete("/blocks/{profile_id}", status_code=status.HTTP_204_NO_CONTENT)
async def unblock_profile(
    profile_id: UUID,
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db),
) -> None:
    await enforce_rate_limit(
        session, scope="blocks", subject=str(user.id), limit=settings.limits.blocks
    )
    actor = await _profile(session, user)
    block = await session.scalar(
        select(PlayerBlock).where(
            PlayerBlock.blocker_profile_id == actor.id,
            PlayerBlock.blocked_profile_id == profile_id,
        )
    )
    if block is not None:
        await session.delete(block)
        await session.commit()


@router.get("/blocks", response_model=list[UUID])
async def list_blocks(
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db),
) -> list[UUID]:
    actor = await _profile(session, user)
    return list(
        (
            await session.scalars(
                select(PlayerBlock.blocked_profile_id)
                .where(PlayerBlock.blocker_profile_id == actor.id)
                .order_by(PlayerBlock.created_at.desc())
            )
        ).all()
    )


@router.post("/reports", response_model=ReportRead, status_code=status.HTTP_201_CREATED)
async def report_profile(
    payload: ReportCreate,
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db),
) -> PlayerReport:
    actor = await _profile(session, user)
    if actor.id == payload.profile_id:
        raise HTTPException(status_code=422, detail="You cannot report your own profile")
    target_exists = await session.scalar(
        select(PlayerProfile.id).where(PlayerProfile.id == payload.profile_id)
    )
    if target_exists is None:
        raise HTTPException(status_code=404, detail="Player profile not found")
    await enforce_rate_limit(
        session,
        scope="player-reports",
        subject=str(actor.id),
        limit=settings.limits.reports,
        window=timedelta(hours=1),
    )
    report = PlayerReport(
        reporter_profile_id=actor.id,
        reported_profile_id=payload.profile_id,
        reason=payload.reason,
    )
    session.add(report)
    try:
        await session.commit()
    except IntegrityError:
        await session.rollback()
        raise HTTPException(status_code=409, detail="Unable to submit report") from None
    await session.refresh(report)
    return report


@router.get("/reports/mine", response_model=list[ReportRead])
async def list_my_reports(
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db),
) -> list[PlayerReport]:
    actor = await _profile(session, user)
    return list(
        (
            await session.scalars(
                select(PlayerReport)
                .where(PlayerReport.reporter_profile_id == actor.id)
                .order_by(PlayerReport.created_at.desc())
            )
        ).all()
    )
