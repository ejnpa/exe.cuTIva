from datetime import datetime

from pydantic import BaseModel, ConfigDict


class NoteReportPublic(BaseModel):
    id: str
    note_id: str
    reporter_id: int
    reason: str
    details: str | None
    status: str
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)
