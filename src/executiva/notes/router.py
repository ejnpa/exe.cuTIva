import asyncio
from typing import Literal

from urllib.parse import quote, unquote

from fastapi import (
    APIRouter,
    Depends,
    HTTPException,
    File,
    Form,
    Response,
    UploadFile,
    status,
    Query
)
from executiva.core.dependencies import (
    get_generated_artifact_service,
    get_notes_service,
)
from executiva.academic_structure.loader import load_structure
from executiva.core.security import get_current_user
from executiva.notes.schemas import NotePublic, SummaryRequest, AudioResquest
from executiva.notes.service import NoteService
from executiva.artifacts.service import GeneratedArtifactService
from executiva.notes.processors.pdf_generator import create_acessability_pdf
from executiva.users.models import User
from executiva.notes.models import Notes

router = APIRouter(prefix="/api/notes", tags=['Notes'] )

def _require_public_note(note) -> Notes:
    if note is None or getattr(note, "visibility_status", "visible") != "visible":
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Apontamento não encontrado",
        )
    return note
@router.get("/structure")
def get_structure():
    """Devolve a árvore de Escolas, Cursos e Disciplinas (JSON) para desenhar as Dropdowns."""
    return load_structure()

@router.get("/", response_model=list[NotePublic])
def list_notes(
    school:str | None=None,
    course:str | None=None,
    year:str | None=None,
    subject:str | None=None,
    limit:int = Query(default=25, ge=1, le=100),
    offset:int = Query(default=0, ge=0),
    service: NoteService = Depends(get_notes_service)
):
    """Devolve os apontamentos que correspondem aos filtros académicos recebidos como parâmetros de consulta.
    """
    return service.get_filtered_notes(school, course, year, subject, limit=limit, offset=offset)

@router.post("/upload")
def upload_file(
    title: str = Form(...),
    school: str = Form(...),
    course: str = Form(...),
    year: str = Form(...),
    subject: str = Form(...),
    file: UploadFile = File(...),
    service: NoteService = Depends(get_notes_service),
    current_user: User = Depends(get_current_user)
):
    """Recebe os campos do formulário e o ficheiro enviado, exige autenticação e delega a validação, armazenamento e persistência ao serviço de apontamentos.
    """
    service.process_upload(title, school, course, year, subject, file, current_user.email)
    return {"message": "Upload completo!"}


@router.get("/me", response_model=list[NotePublic])
def list_my_notes(
        service: NoteService = Depends(get_notes_service),
        current_user: User = Depends(get_current_user),
        limit:int = Query(default=25, ge=1, le=100),
        offset:int = Query(default=0, ge=0)
        ):
    """Devolve apenas os apontamentos de quem fez o login"""
    return service.get_my_notes(
        current_user.email,
        current_user.id,
        limit=limit,
        offset=offset
    )

@router.get("/liked", response_model=list[NotePublic])
def list_liked_notes(
        service: NoteService = Depends(get_notes_service),
        current_user: User = Depends(get_current_user),
        limit:int = Query(default=25, ge=1, le=100),
        offset:int  = Query(default=0, ge=0)
):

    return service.get_liked_note(
        current_user.id,
        limit=limit,
        offset=offset
    )
@router.get("/{note_id}")
def get_note_details(
        note_id: str, service: NoteService = Depends(get_notes_service)
):
    """Ver os detalhes e metadados de um apontamento."""
    note = service.get_note_by_id(note_id)
    _require_public_note(note)
    return {
        "id": note.id,
        "title": note.title,
        "school": note.school,
        "course": note.course,
        "year": note.year,
        "subject": note.subject,
        "file_url": f"/api/notes/{note.id}/view",
        "thumbnail_url": (
            f"/api/notes/{note.id}/thumbnail"
            if note.thumbnail_url
            else None
        )
    }


@router.get("/{note_id}/read")
def read_note(
        note_id: str,
        service: NoteService = Depends(get_notes_service),
        _current_user: User = Depends(get_current_user)
):
    """Exige que o utilizador seja o autor, extrai o conteúdo textual do ficheiro e devolve os metadados juntamente com o texto.
    """
    _require_public_note(service.get_note_by_id(note_id))
    note_data = service.read_note_content(note_id)
    if note_data is None:
        raise HTTPException(
            status_code=404,
            detail="Não encontrado"
        )
    return note_data


@router.get("/{note_id}/view")
def view_note_file(
        note_id: str,
        service: NoteService = Depends(get_notes_service),
):
    """Verifica a propriedade do apontamento, descarrega o ficheiro original e devolve-o inline com o tipo MIME correspondente a PDF ou DOCX.
    """
    _require_public_note(service.get_note_by_id(note_id))
    data = service.prepare_download(note_id)

    if data is None:
        raise HTTPException(
            status_code=404,
            detail="Não encontrado"
        )
    media_type = (
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        if data["filename"].lower().endswith(".docx")
        else "image/png"
        if data["filename"].lower().endswith(".png")
        else "application/pdf"
    )
    return Response(
        content=data["bytes"],
        media_type=media_type,
        headers={"Content-Disposition": "inline"}
    )


@router.get("/{note_id}/thumbnail")
def view_note_thumbnail(
        note_id: str,
        service: NoteService = Depends(get_notes_service),
):
    """Verifica a propriedade do apontamento e devolve a miniatura PNG através da API, sem tornar público o URL do blob.
    """
    note = service.get_note_by_id(note_id)
    _require_public_note(note)
    if not note.thumbnail_url:
        raise HTTPException(status_code=404, detail="Miniatura não encontrada")
    filename = unquote(note.thumbnail_url.rsplit("/", 1)[-1])
    try:
        data = service.storage.download_files_from_storage(filename)
    except Exception as exc:
        raise HTTPException(
            status_code=404,
            detail="Miniatura não encontrada"
        ) from exc
    return Response(
        content=data,
        media_type="image/png",
        headers={"Cache-Control": "private, max-age=3600"}
    )


@router.get("/{note_id}/download")
def download_note_file(
        note_id: str,
        service: NoteService = Depends(get_notes_service),
        _current_user: User = Depends(get_current_user)
):
    """Verifica a propriedade do apontamento e envia o documento como anexo, com um nome de ficheiro codificado para o cabeçalho HTTP.
    """
    _require_public_note(service.get_note_by_id(note_id))
    """Vai buscar o ficheiro à Cloud e injeta-o na resposta como um anexo transferível."""
    data = service.prepare_download(note_id)
    if data is None:
        raise HTTPException(status_code=404, detail="Ficheiro não encontrado")

    # O FastAPI Response devolve os bytes diretamente para o browser fazer download

    media_type = (
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        if data["filename"].lower().endswith(".docx")
        else "image/png"
        if data["filename"].lower().endswith(".png")
        else "application/pdf"
    )
    return Response(
        content=data["bytes"],
        media_type=media_type,
        headers={
            "Content-Disposition": (
                f"attachment; filename*=UTF-8''{quote(data['filename'])}"
            )
        }
    )


@router.delete("/{note_id}")
def delete_note(
        note_id: str,
        service: NoteService = Depends(get_notes_service),
        current_user: User = Depends(get_current_user)
):
    """Apaga da BD e apaga os blobs da Cloud se pertencer ao utilizador."""
    service.delete_note(note_id, current_user.email)
    return {"message": "Apontamento apagado com sucesso"}


def _create_adapted_summary(
    note_id: str,
    options: SummaryRequest,
    service: NoteService,
    artifacts: GeneratedArtifactService,
):
    _require_public_note(service.get_note_by_id(note_id))
    note_data = service.read_note_content(
        note_id,
        include_visual_descriptions=options.include_visual_descriptions,
        allow_external_ocr = options.allow_external_ocr,
    )

    if note_data is None or not note_data['content'].strip():
        raise HTTPException(
            status_code=422,
            detail="Não foi possível extrair texto do apontamento."
        )

    try:
        summary, _ = artifacts.get_or_create_summary(
            note_id,
            note_data['content'],
            profile=options.profile,
            output_language=options.output_language,
            length=options.length,
        )
    except RuntimeError as exc:
        raise HTTPException(
            status_code=502,
            detail=str(exc),
        ) from exc

    pdf_bytes = create_acessability_pdf(note_data["title"], summary)

    return Response(content=pdf_bytes, media_type="application/pdf")


@router.post("/{note_id}/adapt")
def adapt_note(
    note_id: str,
    options: SummaryRequest,
    service: NoteService = Depends(get_notes_service),
    _current_user: User = Depends(get_current_user),
    artifacts: GeneratedArtifactService = Depends(get_generated_artifact_service),
):
    """Gera um resumo segundo o perfil, idioma e opções enviados pelo utilizador."""
    return _create_adapted_summary(note_id, options, service, artifacts)


@router.get("/{note_id}/adapt")
def adapt_note_legacy(
    note_id: str,
    service: NoteService = Depends(get_notes_service),
    _current_user: User = Depends(get_current_user),
    artifacts: GeneratedArtifactService = Depends(get_generated_artifact_service),
):
    """Mantém compatibilidade com clientes antigos; usa as opções por omissão."""
    return _create_adapted_summary(note_id, SummaryRequest(), service, artifacts)


async def _generate_note_audio(
    note_id: str,
    options: AudioResquest,
    service: NoteService,
    artifacts: GeneratedArtifactService,
    *,
    include_cache_key: bool = True,
):
    # OCR, leitura do armazenamento e cache/LLM são chamadas síncronas. Executá-las
    # no event loop bloqueava outros pedidos e deixava o browser sem resposta.
    note = await asyncio.to_thread(service.get_note_by_id, note_id)
    _require_public_note(note)

    note_data = await asyncio.to_thread(
        service.read_note_content,
        note_id,
        include_visual_descriptions=options.include_visual_descriptions,
        allow_external_ocr=options.allow_external_ocr,
    )
    if note_data is None or not note_data['content'].strip():
        raise HTTPException(
            status_code=422,
            detail="Não foi possivel gerar audio"
        )

    text_to_read = note_data["content"]

    if options.audio_type == "adapted":
        try:
            text_to_read, _ = await asyncio.to_thread(
                artifacts.get_or_create_summary,
                note_id,
                note_data["content"],
                profile=options.profile,
                output_language=options.output_language,
                length=options.length,
            )
        except RuntimeError as exc:
            raise HTTPException(status_code=502, detail=str(exc)) from exc

    try:
        # A síntese é async; cache e armazenamento usados dentro dela são síncronos.
        # Mantém o contrato da rota e evita bloquear o event loop durante a TTS.
        audio_bytes, cache_key = await artifacts.get_or_create_audio(
            note_id=note_id,
            variant=options.audio_type,
            text=text_to_read,
        )
    except RuntimeError as exc:
        status_code = 504 if "não enviou áudio durante" in str(exc).casefold() else 502
        raise HTTPException(status_code=status_code, detail=str(exc)) from exc

    headers = {"X-Artifact-Cache-Key": cache_key} if include_cache_key else None
    return Response(content=audio_bytes, media_type="audio/mpeg", headers=headers)


@router.post("/{note_id}/audio")
async def get_note_audio(
    note_id: str,
    options: AudioResquest,
    service: NoteService = Depends(get_notes_service),
    _current_user: User = Depends(get_current_user),
    artifacts: GeneratedArtifactService = Depends(get_generated_artifact_service),
):
    """Gera ou reutiliza áudio usando as opções enviadas no corpo do pedido."""
    return await _generate_note_audio(note_id, options, service, artifacts)


@router.get("/{note_id}/audio")
async def get_note_audio_legacy(
    note_id: str,
    audio_type: Literal["original", "adapted"] = "original",
    service: NoteService = Depends(get_notes_service),
    _current_user: User = Depends(get_current_user),
    artifacts: GeneratedArtifactService = Depends(get_generated_artifact_service),
):
    """Mantém compatibilidade com clientes antigos que usam GET e audio_type."""
    return await _generate_note_audio(
        note_id,
        AudioResquest(audio_type=audio_type),
        service,
        artifacts,
        include_cache_key=False,
    )


@router.post("/{note_id}/like")
def like_note(
        note_id: str,
        current_user: User = Depends(get_current_user),
        service: NoteService = Depends(get_notes_service)
):
    """Regista o gosto do utilizador e devolve a contagem atual."""
    return service.like_note(note_id, current_user.id)



@router.delete("/{note_id}/like")
def delete_like(
        note_id: str,
        current_user: User = Depends(get_current_user),
        service:NoteService = Depends(get_notes_service)
):
    """Remove o gosto do utilizador e devolve a contagem atual."""
    return service.delete_like(note_id, current_user.id)



