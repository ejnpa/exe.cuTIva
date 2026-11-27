from pydantic import BaseModel, ConfigDict
from typing import Literal


class NotePublic(BaseModel):
    """Metadados de um apontamento visíveis na API."""

    id: str
    title: str
    school: str
    course: str
    year: str
    subject: str
    file_url: str
    thumbnail_url: str | None = None
    likes: int = 0
    liked_by_user: bool = False

    model_config = ConfigDict(from_attributes=True)

class NoteContent(NotePublic):
    content: str

class SummaryRequest(BaseModel):
    # Mantém o comportamento atual do resumo por omissão.
    profile: Literal["standard", "adhd", "dyslexia", "adhd_dyslexia"] = "adhd"
    output_language: Literal["pt-PT", "en"] = "pt-PT"
    length: Literal["short", "medium", "detailed"] = "medium"
    include_visual_descriptions: bool = False
    allow_external_ocr: bool = False


class AudioResquest(SummaryRequest):
    audio_type: Literal["original", "adapted"] = "adapted"
