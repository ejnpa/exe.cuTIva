import uuid

from sqlalchemy import Column, String, ForeignKey, Text, DateTime, func
from sqlalchemy.orm import relationship
from executiva.db.base import Base

class NoteReport(Base):
    __tablename__ = "note_reports"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    note_id = Column(ForeignKey("notes.id", ondelete="CASCADE"), nullable=False, index=True)
    reporter_id = Column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    reason = Column(String(40), nullable=False)
    details = Column(Text, nullable=True)
    status = Column(String(20), nullable=False, default="pending", index=True)
    moderator_id = Column(ForeignKey("users.id"), nullable=True)
    decision = Column(String(20), nullable=True)
    decision_note = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    resolved_at = Column(DateTime(timezone=True))

    note = relationship("Notes")
