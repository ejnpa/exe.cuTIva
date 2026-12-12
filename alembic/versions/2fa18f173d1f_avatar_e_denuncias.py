"""avatar e denuncias

Revision ID: 2fa18f173d1f
Revises: 479dfc7973e8
Create Date: 2026-12-09 21:43:21.772537

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '2fa18f173d1f'
down_revision: Union[str, Sequence[str], None] = '479dfc7973e8'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "users",
        sa.Column("avatar_data", sa.Text(), nullable=True),
    )

    op.create_table(
        "note_reports",
        sa.Column("id", sa.String(), primary_key=True),
        sa.Column("note_id", sa.String(), nullable=False),
        sa.Column("reporter_id", sa.Integer(), nullable=False),
        sa.Column("reason", sa.String(32), nullable=False),
        sa.Column("details", sa.String(2000), nullable=True),
        sa.Column(
            "status",
            sa.String(20),
            nullable=False,
            server_default="pending",
        ),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("CURRENT_TIMESTAMP"),
        ),
        sa.ForeignKeyConstraint(
            ["note_id"], ["notes.id"], ondelete="CASCADE"
        ),
        sa.ForeignKeyConstraint(
            ["reporter_id"], ["users.id"], ondelete="CASCADE"
        ),
    )
    op.create_index(
        "ix_note_reports_note_id", "note_reports", ["note_id"]
    )
    op.create_index(
        "ix_note_reports_reporter_id", "note_reports", ["reporter_id"]
    )


def downgrade() -> None:
    op.drop_index("ix_note_reports_reporter_id", table_name="note_reports")
    op.drop_index("ix_note_reports_note_id", table_name="note_reports")
    op.drop_table("note_reports")
    op.drop_column("users", "avatar_data")