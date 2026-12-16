from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.config import settings
from app.db.session import get_db
from app.modules.abuse.services import enforce_rate_limit
from app.modules.accounts.models import User
from app.modules.auth.dependencies import get_current_user, require_unblocked
from app.modules.profiles.models import (
    GameRole,
    PlayerBlock,
    PlayerMatch,
    PlayerPreference,
    PlayerProfile,
)
from app.modules.profiles.schemas import ProfileRead, ProfileUpdate, PublicProfileRead

router = APIRouter(prefix="/profiles", tags=["Profiles"])


async def _profile_query(session: AsyncSession, user_id: UUID) -> PlayerProfile | None:
    result = await session.execute(
        select(PlayerProfile)
        .where(PlayerProfile.user_id == user_id)
        .options(
            selectinload(PlayerProfile.preferred_roles), selectinload(PlayerProfile.preferences)
        )
    )
    return result.scalar_one_or_none()


async def _commit_profile(
    session: AsyncSession, *, steam_id: str | None, profile_id: UUID | None
) -> None:
    try:
        await session.commit()
    except IntegrityError as exc:
        await session.rollback()
        if steam_id is not None:
            query = select(PlayerProfile.id).where(PlayerProfile.steam_id == steam_id)
            if profile_id is not None:
                query = query.where(PlayerProfile.id != profile_id)
            if await session.scalar(query) is not None:
                raise HTTPException(
                    status_code=409, detail="Steam ID is already linked to another profile"
                ) from exc
        raise HTTPException(status_code=409, detail="Profile conflicts with existing data") from exc


@router.get("/me", response_model=ProfileRead, responses={404: {"description": "Анкеты нет"}})
async def get_my_profile(
    user: User = Depends(get_current_user), session: AsyncSession = Depends(get_db)
) -> PlayerProfile:
    profile = await _profile_query(session, user.id)
    if profile is None:
        raise HTTPException(status_code=404, detail="Profile not found")
    return profile


@router.post(
    "/me",
    response_model=ProfileRead,
    status_code=status.HTTP_201_CREATED,
    description="Обязательны nickname и steam_id. Передавайте коды ролей в role_codes.",
    responses={409: {"description": "Анкета уже существует или Steam ID занят"}},
)
async def create_my_profile(
    data: ProfileUpdate,
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db),
) -> PlayerProfile:
    await enforce_rate_limit(
        session, scope="profile", subject=str(user.id), limit=settings.limits.profile
    )
    if not data.nickname:
        raise HTTPException(status_code=422, detail="nickname is required")
    if await _profile_query(session, user.id) is not None:
        raise HTTPException(status_code=409, detail="Profile already exists")
    if not data.steam_id:
        raise HTTPException(status_code=422, detail="steam_id is required")

    roles = []
    if data.role_codes:
        roles = (
            (await session.execute(select(GameRole).where(GameRole.code.in_(data.role_codes))))
            .scalars()
            .all()
        )
        if len(roles) != len(set(data.role_codes)):
            raise HTTPException(status_code=422, detail="Unknown role code")

    values = data.model_dump(exclude_unset=True, exclude={"role_codes", "preferences"})
    profile = PlayerProfile(user_id=user.id, preferred_roles=list(roles), **values)
    session.add(profile)

    if data.preferences is not None:
        profile.preferences = PlayerPreference(**data.preferences.model_dump(exclude_unset=True))

    await _commit_profile(session, steam_id=profile.steam_id, profile_id=None)
    return await _profile_query(session, user.id)  # type: ignore[return-value]


@router.put("/me", response_model=ProfileRead)
async def update_my_profile(
    data: ProfileUpdate,
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db),
) -> PlayerProfile:
    await enforce_rate_limit(
        session, scope="profile", subject=str(user.id), limit=settings.limits.profile
    )
    profile = await _profile_query(session, user.id)
    if profile is None:
        raise HTTPException(status_code=404, detail="Profile not found")

    if data.steam_id is not None and data.steam_id != profile.steam_id:
        await require_unblocked(user, session)

    preference_updates = (
        data.preferences.model_dump(exclude_unset=True) if data.preferences is not None else {}
    )
    if data.preferences is not None:
        current_preferences = profile.preferences
        mmr_min = preference_updates.get(
            "mmr_min", current_preferences.mmr_min if current_preferences is not None else None
        )
        mmr_max = preference_updates.get(
            "mmr_max", current_preferences.mmr_max if current_preferences is not None else None
        )
        if mmr_min is not None and mmr_max is not None and mmr_min > mmr_max:
            raise HTTPException(status_code=422, detail="mmr_min must not exceed mmr_max")

    # Загружаем роли до изменения Steam ID, иначе autoflush обойдёт обработку 409.
    if data.role_codes is not None:
        roles = (
            (await session.execute(select(GameRole).where(GameRole.code.in_(data.role_codes))))
            .scalars()
            .all()
        )
        if len(roles) != len(set(data.role_codes)):
            raise HTTPException(status_code=422, detail="Unknown role code")
        profile.preferred_roles = list(roles)

    values = data.model_dump(exclude_unset=True, exclude={"role_codes", "preferences"})
    for key, value in values.items():
        setattr(profile, key, value)

    if data.preferences is not None:
        if profile.preferences is None:
            profile.preferences = PlayerPreference(profile_id=profile.id)
        for key, value in preference_updates.items():
            setattr(profile.preferences, key, value)

    await _commit_profile(session, steam_id=profile.steam_id, profile_id=profile.id)
    return await _profile_query(session, user.id)  # type: ignore[return-value]


@router.get(
    "/{profile_id}", response_model=PublicProfileRead, dependencies=[Depends(require_unblocked)]
)
async def get_profile(
    profile_id: UUID,
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db),
) -> PlayerProfile:
    result = await session.execute(
        select(PlayerProfile)
        .where(PlayerProfile.id == profile_id, PlayerProfile.available())
        .options(
            selectinload(PlayerProfile.preferred_roles), selectinload(PlayerProfile.preferences)
        )
    )
    profile = result.scalar_one_or_none()
    if profile is None:
        raise HTTPException(status_code=404, detail="Profile not found")
    viewer_profile = await _profile_query(session, user.id)
    is_viewing_self = viewer_profile is not None and viewer_profile.id == profile.id
    if viewer_profile is not None and not is_viewing_self:
        blocked = await session.scalar(
            select(PlayerBlock.id).where(
                or_(
                    (PlayerBlock.blocker_profile_id == viewer_profile.id)
                    & (PlayerBlock.blocked_profile_id == profile.id),
                    (PlayerBlock.blocker_profile_id == profile.id)
                    & (PlayerBlock.blocked_profile_id == viewer_profile.id),
                )
            )
        )
        if blocked is not None:
            raise HTTPException(status_code=404, detail="Profile not found")
    if not profile.is_searching and not is_viewing_self:
        if viewer_profile is None:
            raise HTTPException(status_code=404, detail="Profile not found")
        match = await session.scalar(
            select(PlayerMatch.id).where(
                or_(
                    (PlayerMatch.profile_low_id == viewer_profile.id)
                    & (PlayerMatch.profile_high_id == profile.id),
                    (PlayerMatch.profile_low_id == profile.id)
                    & (PlayerMatch.profile_high_id == viewer_profile.id),
                )
            )
        )
        if match is None:
            raise HTTPException(status_code=404, detail="Profile not found")
    return profile
