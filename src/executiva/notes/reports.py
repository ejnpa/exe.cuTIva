from datetime import datetime, timezone
from uuid import uuid4

from sqlalchemy import Column, DateTime, ForeignKey, Integer, String
from sqlalchemy.orm import relationship, Mapped, mapped_column

from executiva.db.base import Base


class NoteReport(Base):
    __tablename__ = "note_reports"



    id = Column(String(36), primary_key=True, default=lambda: str(uuid4()))
    note_id = Column(
        String,
        ForeignKey("notes.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    reporter_id = Column(
        Integer,
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    reason = Column(String(32), nullable=False)
    details: Mapped[str | None] = mapped_column(String(2000), nullable=True)
    status = Column(String(20), nullable=False, default="pending")
    created_at = Column(
        DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
    )

    note = relationship("Notes")