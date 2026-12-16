from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import exists, or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.config import settings
from app.db.session import get_db
from app.modules.abuse.services import enforce_rate_limit
from app.modules.accounts.models import User
from app.modules.auth.dependencies import get_current_user, require_unblocked
from app.modules.profiles.models import GameRole, PlayerBlock, PlayerProfile
from app.modules.profiles.schemas import PublicProfileRead

router = APIRouter(
    prefix="/discovery", tags=["Discovery"], dependencies=[Depends(require_unblocked)]
)


@router.get(
    "",
    response_model=list[PublicProfileRead],
    responses={409: {"description": "Сначала создайте анкету"}},
)
async def search_profiles(
    nickname: str | None = Query(default=None, max_length=40),
    role: str | None = Query(default=None, max_length=32),
    region: str | None = Query(default=None, max_length=32),
    language: str | None = Query(default=None, max_length=16),
    mmr_min: int | None = Query(default=None, ge=0),
    mmr_max: int | None = Query(default=None, ge=0),
    has_microphone: Literal["true", "false", "all"] | None = Query(default=None),
    sort: Literal["recent", "mmr_asc", "mmr_desc"] = Query(default="recent"),
    limit: int = Query(default=20, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db),
) -> list[PlayerProfile]:
    await enforce_rate_limit(
        session, scope="search", subject=str(user.id), limit=settings.limits.search
    )
    viewer_profile = await session.scalar(
        select(PlayerProfile)
        .where(PlayerProfile.user_id == user.id)
        .options(selectinload(PlayerProfile.preferences))
    )
    if viewer_profile is None:
        raise HTTPException(status_code=409, detail="Create your player profile first")
    preferences = viewer_profile.preferences
    region_filter = region or (preferences.preferred_region if preferences is not None else None)
    language_filter = language or (
        preferences.preferred_language if preferences is not None else None
    )
    mmr_min_filter = mmr_min
    if mmr_min_filter is None and preferences is not None:
        mmr_min_filter = preferences.mmr_min
    mmr_max_filter = mmr_max
    if mmr_max_filter is None and preferences is not None:
        mmr_max_filter = preferences.mmr_max

    query = (
        select(PlayerProfile)
        .where(PlayerProfile.is_searching.is_(True), PlayerProfile.user_id != user.id)
        .where(PlayerProfile.available())
        .where(
            ~exists(
                select(PlayerBlock.id).where(
                    or_(
                        (PlayerBlock.blocker_profile_id == PlayerProfile.id)
                        & (PlayerBlock.blocked_profile_id == viewer_profile.id),
                        (PlayerBlock.blocker_profile_id == viewer_profile.id)
                        & (PlayerBlock.blocked_profile_id == PlayerProfile.id),
                    )
                )
            )
        )
        .options(
            selectinload(PlayerProfile.preferred_roles), selectinload(PlayerProfile.preferences)
        )
    )
    if has_microphone == "true":
        query = query.where(PlayerProfile.has_microphone.is_(True))
    elif has_microphone == "false":
        query = query.where(PlayerProfile.has_microphone.is_(False))
    elif has_microphone is None and preferences is not None and preferences.mic_required:
        query = query.where(PlayerProfile.has_microphone.is_(True))
    if nickname:
        query = query.where(PlayerProfile.nickname.ilike(f"%{nickname}%"))
    if role:
        query = query.where(PlayerProfile.preferred_roles.any(GameRole.code == role))
    if region_filter:
        query = query.where(PlayerProfile.region == region_filter)
    if mmr_min_filter is not None:
        query = query.where(PlayerProfile.mmr >= mmr_min_filter)
    if mmr_max_filter is not None:
        query = query.where(PlayerProfile.mmr <= mmr_max_filter)
    if language_filter:
        query = query.where(PlayerProfile.language == language_filter)
    if sort == "recent":
        query = query.order_by(PlayerProfile.updated_at.desc(), PlayerProfile.id)
    else:
        mmr_order = PlayerProfile.mmr.asc() if sort == "mmr_asc" else PlayerProfile.mmr.desc()
        query = query.order_by(
            mmr_order.nulls_last(), PlayerProfile.updated_at.desc(), PlayerProfile.id
        )
    result = await session.execute(query.limit(limit).offset(offset))
    return list(result.scalars().unique().all())
