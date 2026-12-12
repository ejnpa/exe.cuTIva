from alembic import op
import sqlalchemy as sa

revision = "ab91c0d2e334"
down_revision = "6d91c2f4a8b7"
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        "audio_jobs",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("request_key", sa.String(64), nullable=False),
        sa.Column("user_id", sa.Integer(), nullable=False),
        sa.Column("note_id", sa.String(), nullable=False),
        sa.Column("payload", sa.JSON(), nullable=False),
        sa.Column("status", sa.String(16), nullable=False),
        sa.Column("cache_key", sa.String(64), nullable=True),
        sa.Column("error", sa.String(255), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["note_id"], ["notes.id"], ondelete="CASCADE"),
        sa.UniqueConstraint("request_key", name="uq_audio_jobs_request_key"),
    )
    op.create_index("ix_audio_jobs_status_created", "audio_jobs", ["status", "created_at"])


def downgrade():
    op.drop_index("ix_audio_jobs_status_created", table_name="audio_jobs")
    op.drop_table("audio_jobs")