

from fastapi import APIRouter, Depends, HTTPException, Response


from executiva.core.dependencies import (
    get_notes_service,
    get_generated_artifact_service
)
from executiva.core.security import get_current_user
from executiva.artifacts.service import GeneratedArtifactService
from executiva.notes.service import NoteService
from executiva.users.models import User
from executiva.artifacts.schemas import SavedArtifactRequest,SavedArtifactResponse, SavedArtifactItem

router = APIRouter(prefix="/api/library", tags=['Library'])

@router.get("", response_model=list[SavedArtifactItem])
async def list_library(
        current_user: User = Depends(get_current_user),
        artifacts: GeneratedArtifactService = Depends(get_generated_artifact_service),
):
    """Lista os resumos e áudios guardados pelo utilizador autenticado."""
    return artifacts.cache.list_saved(current_user.id)



@router.post("/save")
async def save_artifact(
        request: SavedArtifactRequest,
        current_user: User = Depends(get_current_user),
        notes: NoteService = Depends(get_notes_service),
        artifacts: GeneratedArtifactService = Depends(get_generated_artifact_service)
):
    """Gera ou reutiliza o artefacto e guarda-o na biblioteca do utilizador."""
    note = notes.get_note_by_id(request.note_id)
    if note is None:
        raise HTTPException(status_code=404, detail="Apontamento não encontrado")

    # O visualizador envia a chave do áudio que o utilizador acabou de ouvir.
    # Associa essa entrada à biblioteca sem repetir extração, resumo ou TTS.
    if request.kind == "audio" and request.cache_key:
        cached = artifacts.cache.get(request.cache_key)
        if (
            cached is None
            or cached.note_id != request.note_id
            or cached.kind != "audio"
            or cached.variant != request.variant
            or not cached.blob_name
        ):
            raise HTTPException(
                status_code=404,
                detail="O áudio preparado já não está disponível.",
            )

        try:
            artifacts.cache.pin(current_user.id, request.cache_key)
        except ValueError as exc:
            raise HTTPException(status_code=404, detail=str(exc)) from exc
        return SavedArtifactResponse(message="Guardado na Biblioteca")

    note_data = notes.read_note_content(
        request.note_id,
        include_visual_descriptions=request.include_visual_descriptions,
        allow_external_ocr=request.allow_external_ocr,
    )

    content = note_data.get("content") if note_data else None
    if not isinstance(content, str) or not content.strip():
        raise HTTPException(
            status_code=404,
            detail="Não foi possivel extrair texto do apontamento.",
        )

    try:
        if request.kind == 'summary':
            _, cache_key = artifacts.get_or_create_summary(
                request.note_id,
                note_data["content"],
                profile=request.profile,
                output_language=request.output_language,
                length=request.length,
            )
        else:
            text_to_read = content
            if request.variant == "adapted":
                text_to_read, _ = artifacts.get_or_create_summary(
                    request.note_id,
                    content,
                    profile = request.profile,
                    output_language = request.output_language,
                    length = request.length,
                )

            _, cache_key = await artifacts.get_or_create_audio(
                request.note_id,
                request.variant,
                text_to_read
            )
        # Guarda na Biblioteca do utilizador autenticado.
        artifacts.cache.pin(current_user.id, cache_key)
    except ValueError as exc:
        raise HTTPException( status_code= 404, detail=str(exc)) from exc
    except RuntimeError as exc:
        raise HTTPException( status_code= 502, detail=str(exc)) from exc
    return SavedArtifactResponse(message="Guardado na Biblioteca")

@router.get("/audio/{artifact_id}")
def get_saved_audio(
        artifact_id: int,
        current_user: User =Depends(get_current_user),
        artifacts: GeneratedArtifactService = Depends(get_generated_artifact_service),

):
    saved = artifacts.cache.get_saved_audio(current_user.id, artifact_id)

    if saved is None or saved.kind != "audio" or not saved.blob_name:
        raise HTTPException(status_code=404, detail="Ficheiro não encontrado")

    audio = artifacts.storage.get_cached_audio(saved.blob_name)
    if audio is None:
        raise HTTPException(status_code=404, detail="Ficheiro não encontrado.")

    return Response(
        content = audio,
        media_type="audio/mpeg",
        headers = {"Cache-Control": "private, no-store"}
    )
