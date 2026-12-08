from __future__ import annotations

from datetime import datetime
from typing import TYPE_CHECKING
from uuid import UUID, uuid4

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    DateTime,
    ForeignKey,
    Integer,
    String,
    Text,
    Uuid,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base

if TYPE_CHECKING:
    from app.modules.accounts.models import User


class PlayerProfile(Base):
    __tablename__ = "player_profiles"

    __table_args__ = (CheckConstraint("mmr >= 0", name="ck_player_profiles_mmr_non_negative"),)

    id: Mapped[UUID] = mapped_column(
        Uuid(as_uuid=True),
        primary_key=True,
        default=uuid4,
    )

    user_id: Mapped[UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        unique=True,
        nullable=False,
    )

    nickname: Mapped[str] = mapped_column(
        String(32),
        nullable=False,
    )

    steam_id: Mapped[str | None] = mapped_column(
        String(32),
        unique=True,
        nullable=True,
    )

    mmr: Mapped[int | None] = mapped_column(
        Integer,
        nullable=True,
    )

    rank: Mapped[str | None] = mapped_column(
        String(32),
        nullable=True,
    )

    region: Mapped[str | None] = mapped_column(
        String(32),
        nullable=True,
    )

    bio: Mapped[str | None] = mapped_column(
        Text,
        nullable=True,
    )

    is_searching: Mapped[bool] = mapped_column(
        Boolean,
        default=True,
        server_default="true",
        nullable=False,
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )

    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )

    user: Mapped[User] = relationship(
        back_populates="profile",
    )
