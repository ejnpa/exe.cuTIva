from alembic import op
import sqlalchemy as sa

revision = "6d91c2f4a8b7"
down_revision = "2fa18f173d1f"
branch_labels = None
depends_on = None

def upgrade() -> None:
    op.drop_constraint(
        "saved_atifacts_cache_key_fkey",
        "saved_atifacts",
        type_="foreignkey",
    )
    op.add_column(
        "saved_atifacts",
        sa.Column(
            "original_available",
            sa.Boolean(),
            nullable=False,
            server_default=sa.true(),
        ),
    )

def downgrade() -> None:
    raise RuntimeError(
        "Não é seguro restaurar a FK: alguns originais e entradas "
        "de cache poderão já ter sido eliminados."
    )
