"""Удалить встроенный чат после перехода на Steam."""

import sqlalchemy as sa
from alembic import op

revision = "7e21c458db90"
down_revision = "263f16bce50c"
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Исключаем запись между проверкой и удалением таблицы.
    op.execute("LOCK TABLE chat_messages IN ACCESS EXCLUSIVE MODE")
    op.execute("""
        DO $$
        BEGIN
            IF EXISTS (SELECT 1 FROM chat_messages) THEN
                RAISE EXCEPTION 'chat_messages is not empty. Archive and clear it before upgrade.';
            END IF;
        END $$;
    """)
    op.drop_table("chat_messages")


def downgrade() -> None:
    op.create_table(
        "chat_messages",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("match_id", sa.Uuid(), nullable=False),
        sa.Column("sender_profile_id", sa.Uuid(), nullable=False),
        sa.Column("body", sa.Text(), nullable=False),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.ForeignKeyConstraint(["match_id"], ["player_matches.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["sender_profile_id"], ["player_profiles.id"], ondelete="CASCADE"),
    )
    op.create_index(
        "ix_chat_messages_match_created_id", "chat_messages", ["match_id", "created_at", "id"]
    )
