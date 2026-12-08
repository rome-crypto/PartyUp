from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import exists, or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.db.session import get_db
from app.modules.accounts.models import User
from app.modules.auth.dependencies import get_current_user
from app.modules.profiles.models import GameRole, PlayerBlock, PlayerProfile
from app.modules.profiles.schemas import ProfileRead

router = APIRouter(prefix="/discovery", tags=["Discovery"])


@router.get("", response_model=list[ProfileRead])
async def search_profiles(
    nickname: str | None = Query(default=None, max_length=32),
    role: str | None = Query(default=None, max_length=32),
    region: str | None = Query(default=None, max_length=32),
    language: str | None = Query(default=None, max_length=16),
    mmr_min: int | None = Query(default=None, ge=0),
    mmr_max: int | None = Query(default=None, ge=0),
    limit: int = Query(default=20, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db),
) -> list[PlayerProfile]:
    viewer_profile_id = await session.scalar(
        select(PlayerProfile.id).where(PlayerProfile.user_id == user.id)
    )
    if viewer_profile_id is None:
        raise HTTPException(status_code=409, detail="Create your player profile first")
    query = (
        select(PlayerProfile)
        .where(PlayerProfile.is_searching.is_(True), PlayerProfile.user_id != user.id)
        .where(
            ~exists(
                select(PlayerBlock.id).where(
                    or_(
                        (PlayerBlock.blocker_profile_id == PlayerProfile.id)
                        & (PlayerBlock.blocked_profile_id == viewer_profile_id),
                        (PlayerBlock.blocker_profile_id == viewer_profile_id)
                        & (PlayerBlock.blocked_profile_id == PlayerProfile.id),
                    )
                )
            )
        )
        .options(
            selectinload(PlayerProfile.preferred_roles), selectinload(PlayerProfile.preferences)
        )
        .order_by(PlayerProfile.updated_at.desc())
    )
    if nickname:
        query = query.where(PlayerProfile.nickname.ilike(f"%{nickname}%"))
    if role:
        query = query.where(PlayerProfile.preferred_roles.any(GameRole.code == role))
    if region:
        query = query.where(PlayerProfile.region == region)
    if mmr_min is not None:
        query = query.where(PlayerProfile.mmr >= mmr_min)
    if mmr_max is not None:
        query = query.where(PlayerProfile.mmr <= mmr_max)
    if language:
        query = query.where(
            or_(
                PlayerProfile.language == language,
                PlayerProfile.preferences.has(preferred_language=language),
            )
        )
    result = await session.execute(query.limit(limit).offset(offset))
    return list(result.scalars().unique().all())
