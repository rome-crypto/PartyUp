"""increase player nickname length to match the profile form

Revision ID: d54b3c18fa02
Revises: ca481f7592bd
Create Date: 2026-12-13
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "d54b3c18fa02"
down_revision: str | None = "ca481f7592bd"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.alter_column(
        "player_profiles",
        "nickname",
        existing_type=sa.String(length=32),
        type_=sa.String(length=40),
        existing_nullable=False,
    )


def downgrade() -> None:
    op.alter_column(
        "player_profiles",
        "nickname",
        existing_type=sa.String(length=40),
        type_=sa.String(length=32),
        existing_nullable=False,
    )
