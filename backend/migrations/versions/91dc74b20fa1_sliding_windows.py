"""Скользящие окна PostgreSQL."""

import sqlalchemy as sa
from alembic import op

revision = "91dc74b20fa1"
down_revision = "d54b3c18fa02"
branch_labels = None
depends_on = None

table = "rate_limit_counters"
timestamp = sa.DateTime(timezone=True)


def upgrade() -> None:
    op.add_column(table, sa.Column("attempts", sa.ARRAY(timestamp)))
    op.add_column(table, sa.Column("expires_at", timestamp))
    # Точных меток нет: сохраняем активные бюджеты по времени последнего запроса.
    # Старый email+IP учитывал также успешные входы, переносить его как ошибки нельзя.
    op.execute("""
        DELETE FROM rate_limit_counters
        WHERE scope = 'auth-login-email-ip' OR updated_at <= now() - interval '1 hour'
    """)
    op.execute("""
        UPDATE rate_limit_counters
        SET attempts = array_fill(updated_at, ARRAY[hits]),
            expires_at = updated_at + CASE scope
                WHEN 'auth-register-ip' THEN interval '10 minutes'
                WHEN 'player-reports' THEN interval '1 hour'
                ELSE interval '1 minute' END
    """)
    for column in ("attempts", "expires_at"):
        op.alter_column(table, column, nullable=False)
    op.create_index("ix_rate_limit_counters_expires_at", table, ["expires_at"])
    for column in ("hits", "window_start", "updated_at"):
        op.drop_column(table, column)


def downgrade() -> None:
    op.add_column(table, sa.Column("hits", sa.Integer()))
    op.add_column(table, sa.Column("window_start", timestamp))
    op.add_column(table, sa.Column("updated_at", timestamp, server_default=sa.func.now()))
    op.execute("""
        DELETE FROM rate_limit_counters WHERE cardinality(attempts) = 0;
    """)
    op.execute("""
        UPDATE rate_limit_counters SET hits = cardinality(attempts),
            updated_at = attempts[cardinality(attempts)],
            window_start = date_bin(CASE scope
                WHEN 'auth-register-ip' THEN interval '10 minutes'
                WHEN 'player-reports' THEN interval '1 hour'
                WHEN 'auth-login-email-ip' THEN interval '15 minutes'
                ELSE interval '1 minute' END, attempts[cardinality(attempts)], 'epoch')
    """)
    for column in ("hits", "window_start", "updated_at"):
        op.alter_column(table, column, nullable=False)
    op.create_check_constraint("ck_rate_limit_counters_positive_hits", table, "hits > 0")
    op.create_index("ix_rate_limit_counters_updated_at", table, ["updated_at"])
    op.drop_column(table, "attempts")
    op.drop_column(table, "expires_at")
