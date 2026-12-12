"""Regista o idioma e a voz usados em cada tarefa de áudio."""

from alembic import op
import sqlalchemy as sa


revision = "c92a7e4f1b3d"
down_revision = "ab91c0d2e334"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column("audio_jobs", sa.Column("language", sa.String(10), nullable=True))
    op.add_column("audio_jobs", sa.Column("voice", sa.String(80), nullable=True))


def downgrade():
    op.drop_column("audio_jobs", "voice")
    op.drop_column("audio_jobs", "language")
