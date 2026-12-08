"""add profile fields and social features

Revision ID: d10a0e00a021
Revises: 9cf637bf6562
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "d10a0e00a021"
down_revision: str | None = "9cf637bf6562"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "token_sessions",
        sa.Column("jti", sa.Uuid(), nullable=False),
        sa.Column("user_id", sa.Uuid(), nullable=False),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("revoked_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("jti"),
    )
    op.create_index("ix_token_sessions_user_id", "token_sessions", ["user_id"])
    op.add_column("player_profiles", sa.Column("avatar_url", sa.String(2048), nullable=True))
    op.add_column("player_profiles", sa.Column("age", sa.Integer(), nullable=True))
    op.add_column("player_profiles", sa.Column("language", sa.String(16), nullable=True))
    op.add_column("player_profiles", sa.Column("play_style", sa.String(100), nullable=True))
    op.create_check_constraint(
        "ck_player_profiles_age_range", "player_profiles", "age IS NULL OR age BETWEEN 1 AND 120"
    )
    op.drop_constraint("ck_player_profiles_mmr_non_negative", "player_profiles", type_="check")
    op.create_check_constraint(
        "ck_player_profiles_mmr_non_negative", "player_profiles", "mmr IS NULL OR mmr >= 0"
    )
    op.create_table(
        "player_likes",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("from_profile_id", sa.Uuid(), nullable=False),
        sa.Column("to_profile_id", sa.Uuid(), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.CheckConstraint("from_profile_id <> to_profile_id", name="ck_player_likes_not_self"),
        sa.ForeignKeyConstraint(["from_profile_id"], ["player_profiles.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["to_profile_id"], ["player_profiles.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("from_profile_id", "to_profile_id", name="uq_player_likes_direction"),
    )
    op.create_table(
        "player_matches",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("profile_low_id", sa.Uuid(), nullable=False),
        sa.Column("profile_high_id", sa.Uuid(), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.CheckConstraint(
            "profile_low_id < profile_high_id", name="ck_player_matches_ordered_pair"
        ),
        sa.ForeignKeyConstraint(["profile_low_id"], ["player_profiles.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["profile_high_id"], ["player_profiles.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("profile_low_id", "profile_high_id", name="uq_player_matches_pair"),
    )
    op.create_table(
        "chat_messages",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("match_id", sa.Uuid(), nullable=False),
        sa.Column("sender_profile_id", sa.Uuid(), nullable=False),
        sa.Column("body", sa.Text(), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(["match_id"], ["player_matches.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["sender_profile_id"], ["player_profiles.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_table(
        "player_blocks",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("blocker_profile_id", sa.Uuid(), nullable=False),
        sa.Column("blocked_profile_id", sa.Uuid(), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.CheckConstraint(
            "blocker_profile_id <> blocked_profile_id", name="ck_player_blocks_not_self"
        ),
        sa.ForeignKeyConstraint(["blocker_profile_id"], ["player_profiles.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["blocked_profile_id"], ["player_profiles.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint(
            "blocker_profile_id", "blocked_profile_id", name="uq_player_blocks_pair"
        ),
    )
    op.create_table(
        "player_reports",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("reporter_profile_id", sa.Uuid(), nullable=False),
        sa.Column("reported_profile_id", sa.Uuid(), nullable=False),
        sa.Column("reason", sa.String(1000), nullable=False),
        sa.Column("status", sa.String(16), server_default="open", nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.CheckConstraint(
            "reporter_profile_id <> reported_profile_id", name="ck_player_reports_not_self"
        ),
        sa.ForeignKeyConstraint(
            ["reporter_profile_id"], ["player_profiles.id"], ondelete="CASCADE"
        ),
        sa.ForeignKeyConstraint(
            ["reported_profile_id"], ["player_profiles.id"], ondelete="CASCADE"
        ),
        sa.PrimaryKeyConstraint("id"),
    )


def downgrade() -> None:
    op.drop_table("player_reports")
    op.drop_table("player_blocks")
    op.drop_table("chat_messages")
    op.drop_table("player_matches")
    op.drop_table("player_likes")
    op.drop_index("ix_token_sessions_user_id", table_name="token_sessions")
    op.drop_table("token_sessions")
    op.drop_constraint("ck_player_profiles_mmr_non_negative", "player_profiles", type_="check")
    op.create_check_constraint("ck_player_profiles_mmr_non_negative", "player_profiles", "mmr >= 0")
    op.drop_constraint("ck_player_profiles_age_range", "player_profiles", type_="check")
    op.drop_column("player_profiles", "play_style")
    op.drop_column("player_profiles", "language")
    op.drop_column("player_profiles", "age")
    op.drop_column("player_profiles", "avatar_url")
