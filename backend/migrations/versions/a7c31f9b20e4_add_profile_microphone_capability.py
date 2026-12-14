"""add microphone availability to player profiles

Revision ID: a7c31f9b20e4
Revises: 4b8a2d9e7f10
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "a7c31f9b20e4"
down_revision: str | None = "4b8a2d9e7f10"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column("player_profiles", sa.Column("has_microphone", sa.Boolean(), nullable=True))


def downgrade() -> None:
    op.drop_column("player_profiles", "has_microphone")
