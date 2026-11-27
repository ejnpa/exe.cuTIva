from typing import Literal

from pydantic import BaseModel, Field

ReportReason = Literal[
    "inappropriate",
    "copyright",
    "incorrect",
    "other"
]

ReportStatus = Literal[
    "pending",
    "in_review",
    "resolved",
    "dismissed"
]

class NoteReportCreate(BaseModel):
    reason: ReportReason
    details: str | None = Field(default=None, max_length=2000)

class NoteReportDecision(BaseModel):
    decision: Literal["hide", "remove", "restore", "dismiss"]
    decision_note: str | None = Field(default=None, max_length=2000)
