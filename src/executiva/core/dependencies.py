from fastapi import Depends, Request
from sqlalchemy.orm import Session

from executiva.ai.service import AIAccessibilityService
from executiva.ai.vision_ocr import VisionOCRService
from executiva.artifacts.cache_repository import GeneratedCacheRepository
from executiva.artifacts.service import GeneratedArtifactService
from executiva.audio.service import AudioService
from executiva.core.config import settings
from executiva.db.session import get_db
from executiva.notes.repository import NotesRepository
from executiva.notes.service import NoteService
from executiva.ai.google_vision_ocr import GoogleVisionOCRService

def get_storage(request:Request):
    return request.app.state.storage

def get_notes_service(
    db: Session = Depends(get_db),
    storage = Depends(get_storage),
) -> NoteService:
    """Cria o serviço de apontamentos com acesso à base de dados e armazenamento."""
    repository = NotesRepository(db)

    external_vision_ocr = (
        GoogleVisionOCRService()
        if settings.google_vision_enabled
        else None
    )
    ocr_cache = GeneratedCacheRepository(
        db=db,
        ttl_days=settings.generated_cache_ttl_days,
    )
    return NoteService(
        repo=repository,
        storage=storage,
        vision_ocr=VisionOCRService(),
        external_vision_ocr=external_vision_ocr,
        ocr_cache=ocr_cache,
    )


def get_generated_artifact_service(
    db: Session = Depends(get_db),
    storage = Depends(get_storage),
) -> GeneratedArtifactService:
    """Cria o serviço de artefactos com acesso à base de dados e ao armazenamento."""
    ttl_days = settings.generated_cache_ttl_days
    cache = GeneratedCacheRepository(
        db=db,
        ttl_days=ttl_days,
    )

    return GeneratedArtifactService(
        cache=cache,
        storage=storage,
        ai_service=AIAccessibilityService(),
        audio_service=AudioService(),
        ttl_days=ttl_days,
    )

