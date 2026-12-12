

from fastapi import APIRouter, Depends, HTTPException, Response, status

from executiva.artifacts.cache_repository import GeneratedCacheRepository
from executiva.core.dependencies import (
    get_notes_service,
    get_generated_artifact_service,
    get_cache_repository
)
from executiva.core.security import get_current_user
from executiva.artifacts.service import GeneratedArtifactService
from executiva.notes.service import NoteService
from executiva.users.models import User
from executiva.artifacts.schemas import (
    SavedArtifactRequest,
    SavedArtifactResponse,
    SavedArtifactPublic,
    SummaryOptions
)
from executiva.storage.interface import StorageInterface
from executiva.storage.factory import get_storage_provider
from executiva.audio.models import AudioJob
router = APIRouter(prefix="/api/library", tags=['Library'])



@router.get("", response_model=list[SavedArtifactPublic])
def list_saved_artifacts(
        response: Response,
        current_user: User = Depends(get_current_user),
        cache: GeneratedCacheRepository = Depends(
            get_cache_repository
        )
):
    response.headers["Cache-Control"] = "private, no-store"
    return cache.list_for_user(current_user.id)

@router.get("/audio/{artifact_id}")
def get_saved_audio(
        artifact_id: int,
        current_user: User = Depends(get_current_user),
        cache: GeneratedCacheRepository = Depends(get_cache_repository),
        storage: StorageInterface = Depends(get_storage_provider)
):
    item = cache.get_saved_for_user(current_user.id, artifact_id)
    if item is None or item.kind != "audio" or not item.blob_name:
        raise HTTPException(
            status.HTTP_404_NOT_FOUND, detail= "Ficheiro não encontrado"
        )

    audio = storage.get_library_audio(item.blob_name)
    if audio is None:
        # Compatibilidade temporária com áudios guardados antes da migração.
        audio = storage.get_cached_audio(item.blob_name)
    if audio is None:
        raise HTTPException(
            status.HTTP_404_NOT_FOUND, detail="Ficheiro audio não encontrado"
        )
    return Response(content=audio, media_type="audio/mpeg", headers={"Cache-Control": "private, no-store"})
@router.post("/save", response_model=SavedArtifactResponse)
async def save_artifact(
    request: SavedArtifactRequest,
    current_user: User = Depends(get_current_user),
    notes: NoteService = Depends(get_notes_service),
    artifacts: GeneratedArtifactService = Depends(
        get_generated_artifact_service
    ),
):
    note = notes.get_note_by_id(request.note_id)
    if note is None:
        raise HTTPException(
            status_code=404,
            detail="Apontamento não encontrado.",
        )

    try:
        original_text = ""
        if request.kind == "summary" or not request.audio_job_id:
            note_data = notes.read_note_content(request.note_id)
            original_text = note_data.get("content", "") if note_data else ""
            if not original_text.strip():
                raise ValueError("Não há texto que se consiga extrair.")

        options = SummaryOptions.model_validate(request.model_dump())
        if request.kind == "summary":
            if request.variant != "adapted" or not request.cache_key:
                raise ValueError(
                    "Indica o resumo em cache a guardar."
                )

            _, cache_key = artifacts.cached_summary(
                request.note_id,
                original_text,
                options,
                current_user.id,
                request.cache_key,
            )
        else:
            if request.audio_job_id:
                job = (
                    artifacts.cache.db.query(AudioJob)
                    .filter_by(
                        id=request.audio_job_id,
                        user_id=current_user.id,
                        note_id=request.note_id,
                        status="ready",
                    )
                    .first()
                )
                if job is None or not job.cache_key:
                    raise ValueError("Audio não encontrado")
                if job.payload.get("audio_type") != request.variant:
                    raise ValueError("O áudio não corresponde à variante escolhida.")
                cache_key = job.cache_key
            else:
                text = original_text

                if request.variant == "adapted":
                    text = artifacts.summary_text_for_audio(
                        note_id=request.note_id,
                        original_text=original_text,
                        options=options,
                        user_id=current_user.id,
                        summary_cache_key=request.summary_cache_key,
                        summary_artifact_id=request.summary_artifact_id,
                    )

                if not request.cache_key:
                    raise ValueError(
                        "Indica o áudio em cache a guardar."
                    )

                cache_key = artifacts.cached_audio_key(
                    request.note_id,
                    request.variant,
                    text,
                    current_user.id,
                    request.cache_key,
                )

        saved = artifacts.cache.pin(
            current_user.id, cache_key, artifacts.storage
        )
    except ValueError as exc:
        raise HTTPException(
            status_code=422,
            detail=str(exc),
        ) from exc

    return SavedArtifactResponse(
        message="Guardado na Biblioteca",
        id=saved.id,
    )
