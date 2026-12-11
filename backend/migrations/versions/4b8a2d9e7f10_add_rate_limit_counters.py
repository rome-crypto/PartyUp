"""add database-backed request rate limit counters

Revision ID: 4b8a2d9e7f10
Revises: d10a0e00a021
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "4b8a2d9e7f10"
down_revision: str | None = "d10a0e00a021"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "rate_limit_counters",
        sa.Column("scope", sa.String(length=32), nullable=False),
        sa.Column("subject_hash", sa.String(length=64), nullable=False),
        sa.Column("window_start", sa.DateTime(timezone=True), nullable=False),
        sa.Column("hits", sa.Integer(), nullable=False),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.CheckConstraint("hits > 0", name="ck_rate_limit_counters_positive_hits"),
        sa.PrimaryKeyConstraint("scope", "subject_hash"),
    )
    op.create_index(
        "ix_rate_limit_counters_updated_at",
        "rate_limit_counters",
        ["updated_at"],
    )


def downgrade() -> None:
    op.drop_index("ix_rate_limit_counters_updated_at", table_name="rate_limit_counters")
    op.drop_table("rate_limit_counters")
