from __future__ import annotations

from datetime import datetime
from uuid import UUID, uuid4

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Column,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    String,
    Table,
    Text,
    UniqueConstraint,
    Uuid,
    func,
    select,
    text,
)
from sqlalchemy.orm import Mapped, column_property, mapped_column, relationship

from app.db.base import Base
from app.modules.accounts.age import age_in_moscow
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
    __table_args__ = (
        CheckConstraint("mmr IS NULL OR mmr >= 0", name="ck_player_profiles_mmr_non_negative"),
        CheckConstraint(
            "age IS NULL OR age BETWEEN 1 AND 120", name="ck_player_profiles_age_range"
        ),
    )

    id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid4)
    user_id: Mapped[UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        unique=True,
        nullable=False,
    )
    nickname: Mapped[str] = mapped_column(String(40), nullable=False)
    blocked_until: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    @classmethod
    def available(cls):
        return cls.blocked_until.is_(None) | (cls.blocked_until <= func.now())

    avatar_url: Mapped[str | None] = mapped_column(String(2048))
    legacy_age: Mapped[int | None] = mapped_column("age", Integer)
    _birth_date = column_property(
        select(User.birth_date).where(User.id == user_id).correlate_except(User).scalar_subquery()
    )

    @property
    def age(self) -> int | None:
        if self._birth_date is None:
            return self.legacy_age
        return age_in_moscow(self._birth_date)

    language: Mapped[str | None] = mapped_column(String(16))
    play_style: Mapped[str | None] = mapped_column(String(100))
    has_microphone: Mapped[bool | None] = mapped_column(Boolean)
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


class PlayerLike(Base):
    __tablename__ = "player_likes"
    __table_args__ = (
        CheckConstraint("from_profile_id <> to_profile_id", name="ck_player_likes_not_self"),
        UniqueConstraint("from_profile_id", "to_profile_id", name="uq_player_likes_direction"),
    )

    id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid4)
    from_profile_id: Mapped[UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("player_profiles.id", ondelete="CASCADE"), nullable=False
    )
    to_profile_id: Mapped[UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("player_profiles.id", ondelete="CASCADE"), nullable=False
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )


class PlayerMatch(Base):
    __tablename__ = "player_matches"
    __table_args__ = (
        CheckConstraint("profile_low_id < profile_high_id", name="ck_player_matches_ordered_pair"),
        UniqueConstraint("profile_low_id", "profile_high_id", name="uq_player_matches_pair"),
        Index("ix_player_matches_profile_high_id", "profile_high_id"),
    )

    id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid4)
    profile_low_id: Mapped[UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("player_profiles.id", ondelete="CASCADE"), nullable=False
    )
    profile_high_id: Mapped[UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("player_profiles.id", ondelete="CASCADE"), nullable=False
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )


class ChatMessage(Base):
    __tablename__ = "chat_messages"
    __table_args__ = (Index("ix_chat_messages_match_created_id", "match_id", "created_at", "id"),)

    id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid4)
    match_id: Mapped[UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("player_matches.id", ondelete="CASCADE"), nullable=False
    )
    sender_profile_id: Mapped[UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("player_profiles.id", ondelete="CASCADE"), nullable=False
    )
    body: Mapped[str] = mapped_column(Text, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )


class PlayerBlock(Base):
    __tablename__ = "player_blocks"
    __table_args__ = (
        CheckConstraint(
            "blocker_profile_id <> blocked_profile_id", name="ck_player_blocks_not_self"
        ),
        UniqueConstraint("blocker_profile_id", "blocked_profile_id", name="uq_player_blocks_pair"),
    )

    id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid4)
    blocker_profile_id: Mapped[UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("player_profiles.id", ondelete="CASCADE"), nullable=False
    )
    blocked_profile_id: Mapped[UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("player_profiles.id", ondelete="CASCADE"), nullable=False
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )


class PlayerReport(Base):
    __tablename__ = "player_reports"
    __table_args__ = (
        Index(
            "uq_open_player_report",
            "reporter_profile_id",
            "reported_profile_id",
            unique=True,
            postgresql_where=text("status = 'open'"),
        ),
        CheckConstraint(
            "reporter_profile_id <> reported_profile_id", name="ck_player_reports_not_self"
        ),
    )

    id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid4)
    reporter_profile_id: Mapped[UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("player_profiles.id", ondelete="CASCADE"), nullable=False
    )
    reported_profile_id: Mapped[UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("player_profiles.id", ondelete="CASCADE"), nullable=False
    )
    reason: Mapped[str] = mapped_column(String(1000), nullable=False)
    status: Mapped[str] = mapped_column(String(16), server_default="open", nullable=False)
    reply: Mapped[str | None] = mapped_column(String(1000))
    resolved_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    resolved_by: Mapped[UUID | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"))
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
