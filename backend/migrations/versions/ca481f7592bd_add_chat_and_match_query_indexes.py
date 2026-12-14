"""add chat and match query indexes

Revision ID: ca481f7592bd
Revises: a7c31f9b20e4
Create Date: 2026-12-13
"""

from collections.abc import Sequence

from alembic import op

revision: str = "ca481f7592bd"
down_revision: str | None = "a7c31f9b20e4"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_index(
        "ix_chat_messages_match_created_id",
        "chat_messages",
        ["match_id", "created_at", "id"],
    )
    op.create_index(
        "ix_player_matches_profile_high_id",
        "player_matches",
        ["profile_high_id"],
    )


def downgrade() -> None:
    op.drop_index("ix_player_matches_profile_high_id", table_name="player_matches")
    op.drop_index("ix_chat_messages_match_created_id", table_name="chat_messages")
