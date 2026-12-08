from __future__ import annotations

from datetime import datetime
from typing import TYPE_CHECKING
from uuid import UUID, uuid4

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Column,
    DateTime,
    ForeignKey,
    Integer,
    String,
    Table,
    Text,
    Uuid,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base

if TYPE_CHECKING:
    from app.modules.accounts.models import User


player_roles = Table(
    "player_roles",
    Base.metadata,
    Column(
        "profile_id",
        Uuid(as_uuid=True),
        ForeignKey("player_profiles.id", ondelete="CASCADE"),
        primary_key=True,
    ),
    Column(
        "role_code",
        String(32),
        ForeignKey("game_roles.code", ondelete="CASCADE"),
        primary_key=True,
    ),
)


class PlayerProfile(Base):
    __tablename__ = "player_profiles"
    __table_args__ = (CheckConstraint("mmr >= 0", name="ck_player_profiles_mmr_non_negative"),)

    id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid4)
    user_id: Mapped[UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        unique=True,
        nullable=False,
    )
    nickname: Mapped[str] = mapped_column(String(32), nullable=False)
    steam_id: Mapped[str | None] = mapped_column(String(32), unique=True)
    mmr: Mapped[int | None] = mapped_column(Integer)
    rank: Mapped[str | None] = mapped_column(String(32))
    region: Mapped[str | None] = mapped_column(String(32))
    bio: Mapped[str | None] = mapped_column(Text)
    is_searching: Mapped[bool] = mapped_column(
        Boolean, default=True, server_default="true", nullable=False
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )

    user: Mapped[User] = relationship(back_populates="profile")
    preferred_roles: Mapped[list[GameRole]] = relationship(
        secondary=player_roles, back_populates="profiles"
    )
    preferences: Mapped[PlayerPreference | None] = relationship(
        back_populates="profile", uselist=False, cascade="all, delete-orphan"
    )


class GameRole(Base):
    __tablename__ = "game_roles"

    code: Mapped[str] = mapped_column(String(32), primary_key=True)
    name: Mapped[str] = mapped_column(String(64), nullable=False, unique=True)
    sort_order: Mapped[int] = mapped_column(Integer, nullable=False, unique=True)

    profiles: Mapped[list[PlayerProfile]] = relationship(
        secondary=player_roles, back_populates="preferred_roles"
    )


class PlayerPreference(Base):
    __tablename__ = "player_preferences"
    __table_args__ = (
        CheckConstraint(
            "mmr_min IS NULL OR mmr_min >= 0",
            name="ck_player_preferences_mmr_min_non_negative",
        ),
        CheckConstraint(
            "mmr_max IS NULL OR mmr_max >= 0",
            name="ck_player_preferences_mmr_max_non_negative",
        ),
        CheckConstraint(
            "mmr_min IS NULL OR mmr_max IS NULL OR mmr_min <= mmr_max",
            name="ck_player_preferences_mmr_range",
        ),
    )

    profile_id: Mapped[UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("player_profiles.id", ondelete="CASCADE"),
        primary_key=True,
    )
    mmr_min: Mapped[int | None] = mapped_column(Integer)
    mmr_max: Mapped[int | None] = mapped_column(Integer)
    preferred_region: Mapped[str | None] = mapped_column(String(32))
    preferred_language: Mapped[str | None] = mapped_column(String(16))
    mic_required: Mapped[bool] = mapped_column(
        Boolean, default=False, server_default="false", nullable=False
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )

    profile: Mapped[PlayerProfile] = relationship(back_populates="preferences")
