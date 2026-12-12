from typing import Literal
from pydantic import BaseModel, ConfigDict
from datetime import datetime


class SummaryOptions(BaseModel):
    profile: Literal["standard", "adhd", "dyslexia", "adhd_dyslexia"] = "standard"
    include_glossary: bool = False
    length: Literal["short", "medium", "detailed"] = "medium"
    output_language: Literal["pt-PT", "en"] = "pt-PT"

class AudioRequest(SummaryOptions):
    audio_type: Literal["original", "adapted"] = "original"
    summary_cache_key: str | None = None
    summary_artifact_id: int | None = None
    audio_language: Literal["auto", "pt-PT", "en"] = "auto"


class SavedArtifactRequest(SummaryOptions):
    """Dados enviados para gerar e guardar um artefacto na biblioteca."""
    note_id: str
    kind: Literal["summary", "audio"]
    variant: Literal["original", "adapted"] = "adapted"
    cache_key: str | None = None
    summary_cache_key: str | None = None
    summary_artifact_id: int | None = None
    audio_job_id: str | None = None

class SavedArtifactResponse(BaseModel):
    """Confirmação devolvida depois de guardar o artefacto."""
    message: str
    id: int

class SavedArtifactPublic(BaseModel):
    id: int
    note_id: str
    note_title: str
    kind: Literal["summary", "audio"]
    variant: Literal["original", "adapted"]
    result_text: str | None
    saved_at: datetime
    original_available: bool

    model_config =  ConfigDict(from_attributes=True)