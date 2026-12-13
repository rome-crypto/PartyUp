from datetime import datetime, timedelta
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.session import get_db
from app.modules.abuse.services import enforce_rate_limit
from app.modules.accounts.models import User
from app.modules.auth.dependencies import get_current_user
from app.modules.profiles.models import PlayerBlock, PlayerLike, PlayerMatch, PlayerProfile

router = APIRouter(prefix="/matches", tags=["Matches"])


class LikeResult(BaseModel):
    liked: bool = True
    matched: bool
    match_id: UUID | None = None


class MatchView(BaseModel):
    id: UUID
    created_at: datetime
    partner_profile_id: UUID
    partner_nickname: str
    partner_steam_id: str | None


async def _my_profile(session: AsyncSession, user_id: UUID) -> PlayerProfile:
    profile = await session.scalar(select(PlayerProfile).where(PlayerProfile.user_id == user_id))
    if profile is None:
        raise HTTPException(status_code=409, detail="Create your player profile first")
    return profile


async def _blocked(session: AsyncSession, first: UUID, second: UUID) -> bool:
    return (
        await session.scalar(
            select(PlayerBlock.id).where(
                or_(
                    (PlayerBlock.blocker_profile_id == first)
                    & (PlayerBlock.blocked_profile_id == second),
                    (PlayerBlock.blocker_profile_id == second)
                    & (PlayerBlock.blocked_profile_id == first),
                )
            )
        )
        is not None
    )


@router.post("/likes/{target_profile_id}", response_model=LikeResult)
async def like_profile(
    target_profile_id: UUID,
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db),
) -> LikeResult:
    source = await _my_profile(session, user.id)
    if source.id == target_profile_id:
        raise HTTPException(status_code=422, detail="You cannot like your own profile")

    await enforce_rate_limit(
        session,
        scope="player-likes",
        subject=str(source.id),
        limit=30,
        window=timedelta(minutes=1),
    )
    source_profile_id = source.id
    pair_ids = sorted((source_profile_id, target_profile_id), key=str)
    locked_profiles = (
        await session.scalars(
            select(PlayerProfile)
            .where(PlayerProfile.id.in_(pair_ids))
            .order_by(PlayerProfile.id)
            .with_for_update()
            .execution_options(populate_existing=True)
        )
    ).all()
    profiles_by_id = {profile.id: profile for profile in locked_profiles}
    source = profiles_by_id.get(source_profile_id)
    target = profiles_by_id.get(target_profile_id)
    if source is None:
        raise HTTPException(status_code=409, detail="Create your player profile first")
    if target is None or not target.is_searching:
        raise HTTPException(status_code=404, detail="Player profile not found")
    if await _blocked(session, source.id, target.id):
        raise HTTPException(status_code=403, detail="This interaction is unavailable")

    existing = await session.scalar(
        select(PlayerLike).where(
            PlayerLike.from_profile_id == source.id,
            PlayerLike.to_profile_id == target.id,
        )
    )
    if existing is None:
        session.add(PlayerLike(from_profile_id=source.id, to_profile_id=target.id))

    reverse = await session.scalar(
        select(PlayerLike).where(
            PlayerLike.from_profile_id == target.id,
            PlayerLike.to_profile_id == source.id,
        )
    )
    if reverse is None:
        await session.commit()
        return LikeResult(matched=False)

    low, high = sorted((source.id, target.id), key=str)
    match = await session.scalar(
        select(PlayerMatch).where(
            PlayerMatch.profile_low_id == low,
            PlayerMatch.profile_high_id == high,
        )
    )
    if match is None:
        match = PlayerMatch(profile_low_id=low, profile_high_id=high)
        session.add(match)
        try:
            await session.commit()
        except IntegrityError:
            await session.rollback()
            match = await session.scalar(
                select(PlayerMatch).where(
                    PlayerMatch.profile_low_id == low,
                    PlayerMatch.profile_high_id == high,
                )
            )
            if match is None:
                raise
    else:
        await session.commit()
    return LikeResult(matched=True, match_id=match.id)


@router.get("", response_model=list[MatchView])
async def list_matches(
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db),
) -> list[MatchView]:
    profile = await _my_profile(session, user.id)
    matches = (
        await session.scalars(
            select(PlayerMatch)
            .where(
                or_(
                    PlayerMatch.profile_low_id == profile.id,
                    PlayerMatch.profile_high_id == profile.id,
                )
            )
            .order_by(PlayerMatch.created_at.desc())
        )
    ).all()
    result: list[MatchView] = []
    for match in matches:
        partner_id = (
            match.profile_high_id if match.profile_low_id == profile.id else match.profile_low_id
        )
        if await _blocked(session, profile.id, partner_id):
            continue
        partner = await session.scalar(select(PlayerProfile).where(PlayerProfile.id == partner_id))
        if partner is not None:
            result.append(
                MatchView(
                    id=match.id,
                    created_at=match.created_at,
                    partner_profile_id=partner.id,
                    partner_nickname=partner.nickname,
                    partner_steam_id=partner.steam_id,
                )
            )
    return result
