from datetime import UTC, datetime, timedelta
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field, field_validator
from sqlalchemy import func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.session import get_db
from app.modules.accounts.models import User
from app.modules.auth.dependencies import get_current_user
from app.modules.profiles.models import ChatMessage, PlayerBlock, PlayerMatch, PlayerProfile

router = APIRouter(prefix="/matches", tags=["Chat"])


class MessageCreate(BaseModel):
    body: str = Field(min_length=1, max_length=4000)

    @field_validator("body")
    @classmethod
    def body_not_blank(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Message cannot be blank")
        return value


class MessageRead(BaseModel):
    id: UUID
    match_id: UUID
    sender_profile_id: UUID
    body: str
    created_at: datetime


async def _authorized_match(
    session: AsyncSession, user: User, match_id: UUID
) -> tuple[PlayerMatch, PlayerProfile]:
    profile = await session.scalar(select(PlayerProfile).where(PlayerProfile.user_id == user.id))
    if profile is None:
        raise HTTPException(status_code=409, detail="Create your player profile first")
    match = await session.scalar(
        select(PlayerMatch).where(
            PlayerMatch.id == match_id,
            or_(
                PlayerMatch.profile_low_id == profile.id,
                PlayerMatch.profile_high_id == profile.id,
            ),
        )
    )
    if match is None:
        raise HTTPException(status_code=404, detail="Match not found")

    partner_id = (
        match.profile_high_id if match.profile_low_id == profile.id else match.profile_low_id
    )
    block = await session.scalar(
        select(PlayerBlock.id).where(
            or_(
                (PlayerBlock.blocker_profile_id == profile.id)
                & (PlayerBlock.blocked_profile_id == partner_id),
                (PlayerBlock.blocker_profile_id == partner_id)
                & (PlayerBlock.blocked_profile_id == profile.id),
            )
        )
    )
    if block is not None:
        raise HTTPException(status_code=403, detail="Chat is unavailable")
    return match, profile


@router.get("/{match_id}/messages", response_model=list[MessageRead])
async def read_messages(
    match_id: UUID,
    limit: int = Query(default=50, ge=1, le=100),
    before: datetime | None = None,
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db),
) -> list[ChatMessage]:
    await _authorized_match(session, user, match_id)
    query = select(ChatMessage).where(ChatMessage.match_id == match_id)
    if before is not None:
        query = query.where(ChatMessage.created_at < before)
    messages = (
        await session.scalars(query.order_by(ChatMessage.created_at.desc()).limit(limit))
    ).all()
    return list(reversed(messages))


@router.post("/{match_id}/messages", response_model=MessageRead, status_code=201)
async def send_message(
    match_id: UUID,
    payload: MessageCreate,
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db),
) -> ChatMessage:
    _, profile = await _authorized_match(session, user, match_id)
    cutoff = datetime.now(UTC) - timedelta(minutes=1)
    recent_count = await session.scalar(
        select(func.count(ChatMessage.id)).where(
            ChatMessage.sender_profile_id == profile.id,
            ChatMessage.created_at >= cutoff,
        )
    )
    if recent_count is not None and recent_count >= 20:
        raise HTTPException(status_code=429, detail="Message rate limit exceeded")

    message = ChatMessage(
        match_id=match_id,
        sender_profile_id=profile.id,
        body=payload.body,
    )
    session.add(message)
    await session.commit()
    await session.refresh(message)
    return message
