"""Дата рождения и принятие соглашения при регистрации."""

import sqlalchemy as sa
from alembic import op

revision = "ab41c60384d2"
down_revision = "91dc74b20fa1"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("users", sa.Column("birth_date", sa.Date()))
    op.add_column("users", sa.Column("terms_version", sa.String(32)))
    op.add_column("users", sa.Column("terms_accepted_at", sa.DateTime(timezone=True)))


def downgrade() -> None:
    op.drop_column("users", "terms_accepted_at")
    op.drop_column("users", "terms_version")
    op.drop_column("users", "birth_date")
