"""Роли, временные блокировки и решения по жалобам."""

import sqlalchemy as sa
from alembic import op

revision = "ce7184a2d310"
down_revision = "91dc74b20fa1"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("users", sa.Column("role", sa.String(16), server_default="user", nullable=False))
    op.add_column("player_profiles", sa.Column("blocked_until", sa.DateTime(timezone=True)))
    op.add_column("player_reports", sa.Column("reply", sa.String(1000)))
    op.add_column("player_reports", sa.Column("resolved_at", sa.DateTime(timezone=True)))
    op.add_column(
        "player_reports",
        sa.Column("resolved_by", sa.Uuid(), sa.ForeignKey("users.id", ondelete="SET NULL")),
    )
    # Сохраняем старые обращения, оставляя в очереди самое раннее по каждой паре.
    op.execute("""
        WITH ranked AS (
            SELECT id, row_number() OVER (
                PARTITION BY reporter_profile_id, reported_profile_id ORDER BY created_at, id
            ) AS position
            FROM player_reports WHERE status = 'open'
        )
        UPDATE player_reports SET status = 'duplicate'
        FROM ranked WHERE player_reports.id = ranked.id AND ranked.position > 1
    """)
    op.create_index(
        "uq_open_player_report",
        "player_reports",
        ["reporter_profile_id", "reported_profile_id"],
        unique=True,
        postgresql_where=sa.text("status = 'open'"),
    )


def downgrade() -> None:
    op.drop_index("uq_open_player_report", table_name="player_reports")
    op.execute("UPDATE player_reports SET status = 'open' WHERE status = 'duplicate'")
    for column in ("resolved_by", "resolved_at", "reply"):
        op.drop_column("player_reports", column)
    op.drop_column("player_profiles", "blocked_until")
    op.drop_column("users", "role")
