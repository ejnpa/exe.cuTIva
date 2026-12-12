from datetime import datetime, timezone

from sqlalchemy import Column, Integer, String, DateTime, ForeignKey, JSON
from executiva.db.base import Base

def _utc_now():
    return datetime.now(timezone.utc)


class AudioJob(Base):
    __tablename__ = 'audio_jobs'
    id = Column(String(36), primary_key=True)
    request_key = Column(String(64), unique=True, nullable=False)
    user_id = Column(Integer, ForeignKey('users.id', ondelete="CASCADE"), nullable=False)
    note_id = Column(String, ForeignKey("notes.id", ondelete="CASCADE"), nullable=False)
    language = Column(String(10), nullable=True)
    voice = Column(String(80), nullable=True)
    payload = Column(JSON, nullable=False)
    status = Column(String(16), nullable=False, default='pending')
    cache_key = Column(String(64), nullable=True)
    error = Column(String(255), nullable=True)
    created_at = Column(DateTime(timezone=True), default=_utc_now, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=_utc_now, nullable=False, onupdate=_utc_now)
