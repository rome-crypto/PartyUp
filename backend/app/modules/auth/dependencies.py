from fastapi import Depends, HTTPException
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.security import current_user as get_current_user
from app.db.session import get_db
from app.modules.accounts.models import User
from app.modules.profiles.models import PlayerProfile


async def require_unblocked(
    user: User = Depends(get_current_user), session: AsyncSession = Depends(get_db)
) -> None:
    blocked = await session.scalar(
        select(PlayerProfile.id).where(
            PlayerProfile.user_id == user.id, PlayerProfile.blocked_until > func.now()
        )
    )
    if blocked:
        raise HTTPException(status_code=403, detail="Temporarily blocked")
