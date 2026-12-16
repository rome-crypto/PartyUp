from datetime import datetime, timedelta
from typing import Literal
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import aliased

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
    status: Literal["open", "approved", "rejected", "duplicate"]
    reply: str | None
    resolved_at: datetime | None
    created_at: datetime


class AdminReport(ReportRead):
    reporter_profile_id: UUID
    reporter_nickname: str
    reported_nickname: str
    reported_steam_id: str | None


class Decision(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")

    status: Literal["approved", "rejected"]
    reply: str = Field(min_length=1, max_length=1000)
    block_hours: int | None = Field(
        default=None, ge=1, le=8760, strict=True, description="Обязательно только для approved"
    )

    @model_validator(mode="after")
    def check_duration(self):
        if (self.status == "approved") != (self.block_hours is not None):
            raise ValueError("Provide block_hours only for an approved report")
        return self


class AdminBlock(BaseModel):
    id: UUID
    nickname: str
    blocked_until: datetime


def require_admin(user: User = Depends(get_current_user)) -> User:
    if user.role != "admin":
        raise HTTPException(status_code=403, detail="Administrator required")
    return user


admin_errors = {
    401: {"description": "Требуется авторизация"},
    403: {"description": "Нет прав на административное действие"},
}


@router.get("/admin/reports", response_model=list[AdminReport], responses=admin_errors)
async def open_reports(
    limit: int = Query(50, ge=1, le=100),
    offset: int = Query(0, ge=0),
    admin: User = Depends(require_admin),
    session: AsyncSession = Depends(get_db),
):
    reporter = aliased(PlayerProfile)
    rows = await session.execute(
        select(PlayerReport, reporter.nickname, PlayerProfile.nickname, PlayerProfile.steam_id)
        .join(reporter, reporter.id == PlayerReport.reporter_profile_id)
        .join(PlayerProfile, PlayerProfile.id == PlayerReport.reported_profile_id)
        .where(PlayerReport.status == "open")
        .order_by(PlayerReport.created_at, PlayerReport.id)
        .limit(limit)
        .offset(offset)
    )
    return [
        AdminReport(
            **ReportRead.model_validate(report, from_attributes=True).model_dump(),
            reporter_profile_id=report.reporter_profile_id,
            reporter_nickname=author,
            reported_nickname=nickname,
            reported_steam_id=steam_id,
        )
        for report, author, nickname, steam_id in rows
    ]


@router.post(
    "/admin/reports/{report_id}/decision",
    response_model=ReportRead,
    responses={
        **admin_errors,
        404: {"description": "Жалоба или анкета не найдена"},
        409: {"description": "Жалоба уже закрыта"},
    },
)
async def decide_report(
    report_id: UUID,
    decision: Decision,
    admin: User = Depends(require_admin),
    session: AsyncSession = Depends(get_db),
) -> PlayerReport:
    report = await session.get(PlayerReport, report_id, with_for_update=True)
    if report is None:
        raise HTTPException(status_code=404, detail="Report not found")
    if report.status != "open":
        raise HTTPException(status_code=409, detail="Report already closed")
    target = await session.get(PlayerProfile, report.reported_profile_id, with_for_update=True)
    if target is None:
        raise HTTPException(status_code=404, detail="Profile not found")
    if target.user_id == admin.id:
        raise HTTPException(status_code=403, detail="Cannot review a report against yourself")
    now = await session.scalar(select(func.clock_timestamp()))
    if decision.block_hours is not None:
        until = now + timedelta(hours=decision.block_hours)
        target.blocked_until = max(target.blocked_until or now, until)
    report.status = decision.status
    report.resolved_at = now
    report.resolved_by = admin.id
    report.reply = decision.reply
    await session.commit()
    return report


@router.get("/admin/blocks", response_model=list[AdminBlock], responses=admin_errors)
async def list_admin_blocks(
    admin: User = Depends(require_admin), session: AsyncSession = Depends(get_db)
):
    profiles = await session.scalars(
        select(PlayerProfile)
        .where(PlayerProfile.blocked_until > func.now())
        .order_by(PlayerProfile.blocked_until)
    )
    return profiles.all()


@router.delete(
    "/admin/blocks/{profile_id}",
    status_code=204,
    responses={**admin_errors, 404: {"description": "Анкета не найдена"}},
)
async def lift_block(
    profile_id: UUID,
    admin: User = Depends(require_admin),
    session: AsyncSession = Depends(get_db),
) -> None:
    profile = await session.get(PlayerProfile, profile_id, with_for_update=True)
    if profile is None:
        raise HTTPException(status_code=404, detail="Profile not found")
    if profile.user_id == admin.id:
        raise HTTPException(status_code=403, detail="Cannot lift your own block")
    profile.blocked_until = None
    await session.commit()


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


@router.post(
    "/reports",
    response_model=ReportRead,
    status_code=status.HTTP_201_CREATED,
    responses={409: {"description": "Нет анкеты или уже есть открытая жалоба на этого игрока"}},
)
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
    except IntegrityError as error:
        await session.rollback()
        if getattr(error.orig, "sqlstate", None) == "23505":
            raise HTTPException(status_code=409, detail="Report already open") from None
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
