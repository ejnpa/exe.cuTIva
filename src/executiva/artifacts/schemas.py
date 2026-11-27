from typing import Literal
from pydantic import BaseModel
from datetime import datetime

class SavedArtifactRequest(BaseModel):
    """Dados enviados para gerar e guardar um artefacto na biblioteca."""
    note_id: str
    kind: Literal["summary", "audio"]
    variant: Literal["original", "adapted"] = "adapted"
    profile: Literal["standard", "adhd", "dyslexia", "adhd_dyslexia"] = "adhd"
    output_language: Literal["pt-PT", "en"] = "pt-PT"
    length: Literal["short", "medium", "detailed"] = "medium"
    include_visual_descriptions: bool = False
    allow_external_ocr: bool = False
    cache_key: str | None = None


class SavedArtifactResponse(BaseModel):
    """Confirmação devolvida depois de guardar o artefacto."""
    message: str

class SavedArtifactItem(BaseModel):
    id: int
    note_id: str
    note_title: str
    kind: Literal["summary", "audio"]
    variant: Literal["original", "adapted"]
    result_text: str | None
    saved_at: datetime

    class Config:
        from_attributes = True

