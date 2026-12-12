from urllib.parse import quote, unquote, urlsplit
from sqlalchemy.orm import Session


from fastapi import (
    APIRouter,
    Depends,
    HTTPException,
    File,
    Query,
    Form,
    Response,
    UploadFile
)

from executiva.db.session import get_db
from executiva.core.dependencies import (
    get_generated_artifact_service,
    get_notes_service,
)
from executiva.academic_structure.loader import load_structure
from executiva.core.security import get_current_user
from executiva.notes.schemas import NotePublic
from executiva.notes.service import NoteService
from executiva.artifacts.service import GeneratedArtifactService
from executiva.artifacts.schemas import AudioRequest, SummaryOptions
from executiva.notes.processors.pdf_generator import create_acessability_pdf
from executiva.users.models import User
from executiva.notes.reports import NoteReport
from executiva.notes.schemas import NotesReportCreate

router = APIRouter(prefix="/api/notes", tags=['Notes'] )

def _require_note_owner(note, current_user: User) -> None:
    """Confirma que o apontamento existe e pertence ao utilizador autenticado. Interrompe com HTTP 404 ou HTTP 403, respetivamente, se a condição não se verificar.
    """
    if note is None:
        raise HTTPException(
            status_code=404,
            detail="Apontamento não encontrado"
        )
    if note.author != current_user.email:
        raise HTTPException(
            status_code=403,
            detail="Não tem permissão para aceder a este apontamento"
        )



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
    limit: int = Query(default=24, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    service: NoteService = Depends(get_notes_service)
):
    """Devolve os apontamentos que correspondem aos filtros académicos recebidos como parâmetros de consulta.
    """
    return service.get_filtered_notes(
        school, course, year, subject,
        limit=limit,
        offset=offset
    )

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
def list_my_notes(service: NoteService = Depends(get_notes_service),
                  current_user: User = Depends(get_current_user)):
    """Devolve apenas os apontamentos de quem fez o login"""
    return service.get_my_notes(current_user.email, current_user.id)


@router.get("/liked", response_model=list[NotePublic])
def list_liked_notes(
        service: NoteService = Depends(get_notes_service),
        current_user: User = Depends(get_current_user),
):
    return service.get_liked_notes(current_user.id)

@router.get("/{note_id}")
def get_note_details(
        note_id: str, service: NoteService = Depends(get_notes_service)
):
    """Ver os detalhes e metadados de um apontamento."""
    note = service.get_note_by_id(note_id)
    if note is None:
        raise HTTPException(
            status_code=404,
            detail="Não encontrado"
        )
    return {
        "id": note.id,
        "title": note.title,
        "school": note.school,
        "course": note.course,
        "year": note.year,
        "subject": note.subject,
        "author": note.author,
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
        current_user: User = Depends(get_current_user)
):
    """Exige que o utilizador seja o autor, extrai o conteúdo textual do ficheiro e devolve os metadados juntamente com o texto.
    """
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
    data = service.prepare_download(note_id)

    if data is None:
        raise HTTPException(
            status_code=404,
            detail="Não encontrado"
        )
    media_type = (
        "image/png"
        if data["filename"].lower().endswith(".png")
        else "application/pdf"
    )
    return Response(
        content=data["bytes"],
        media_type=media_type,
        headers={
            "Content-Disposition": "inline",
            "Cache-Control": "public, max-age=3600",
        }
    )


@router.get("/{note_id}/thumbnail")
def view_note_thumbnail(
        note_id: str,
        service: NoteService = Depends(get_notes_service),
):
    """Verifica a propriedade do apontamento e devolve a miniatura PNG através da API, sem tornar público o URL do blob.
    """
    note = service.get_note_by_id(note_id)
    if note is None or not note.thumbnail_url:
        raise HTTPException(status_code=404, detail="Thumbnail não encontrado")
    filename = unquote(urlsplit(note.thumbnail_url).path.rsplit("/", 1)[1])
    try:
        data = service.storage.download_files_from_storage(filename)
    except Exception as exc:
        raise HTTPException(
            status_code=404,
            detail="Thumbnail não encontrado"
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
        current_user: User = Depends(get_current_user)
):
    """Vai buscar o ficheiro à Cloud e injeta-o na resposta como um anexo transferível."""
    data = service.prepare_download(note_id)
    if data is None:
        raise HTTPException(status_code=404, detail="Ficheiro não encontrado")

    # O FastAPI Response devolve os bytes diretamente para o browser fazer download

    media_type = (
        "image/png"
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

@router.post("/{note_id}/summary")
def generate_summary(
    note_id: str,
    options: SummaryOptions,
    service: NoteService = Depends(get_notes_service),
    current_user: User = Depends(get_current_user),
    artifacts: GeneratedArtifactService = Depends(
        get_generated_artifact_service
    ),
):
    note_data = service.read_note_content(note_id)
    if not note_data or not note_data.get("content", "").strip():
        raise HTTPException(
            status_code=422,
            detail="Não há texto para resumir.",
        )

    try:
        text, cache_key = artifacts.get_or_create_summary(
            note_id,
            note_data["content"],
            options,
            user_id=current_user.id,
        )
    except RuntimeError as exc:
        raise HTTPException(
            status_code=502,
            detail=str(exc),
        ) from exc

    return {"text": text, "cache_key": cache_key}


@router.post("/{note_id}/adapt")
def adapt_note(
        note_id: str,
        options: SummaryOptions ,
        service: NoteService = Depends(get_notes_service),
        current_user: User = Depends(get_current_user),
        artifacts: GeneratedArtifactService = Depends(get_generated_artifact_service)
):
    """Extrai o texto do ficheiro e envia para a IA formatar."""
    note_data = service.read_note_content(note_id)

    if note_data is None or not note_data['content']:
        raise HTTPException(
            status_code=404,
            detail="Não foi possível extrair texto do apontamento."
        )
    try:
        summary, _ = artifacts.get_or_create_summary(
            note_id,
            note_data['content'],
            options,
            user_id=current_user.id
        )
    except RuntimeError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc
    pdf = create_acessability_pdf(note_data["title"], summary)

    return Response(content=pdf, media_type="application/pdf")


@router.post("/{note_id}/audio")
async def get_note_audio(
    note_id: str,
    options: AudioRequest,
    service: NoteService = Depends(get_notes_service),
    current_user: User = Depends(get_current_user),
    artifacts: GeneratedArtifactService = Depends(
        get_generated_artifact_service
    ),
):
    note_data = service.read_note_content(note_id)
    if not note_data or not note_data.get("content", "").strip():
        raise HTTPException(
            status_code=422,
            detail="Não há texto para gerar áudio.",
        )

    text = note_data["content"]
    summary_options = SummaryOptions.model_validate(
        options.model_dump()
    )

    try:
        if options.audio_type == "adapted":
            text = artifacts.summary_text_for_audio(
                note_id=note_id,
                original_text=text,
                options=summary_options,
                user_id=current_user.id,
                summary_cache_key=options.summary_cache_key,
                summary_artifact_id=options.summary_artifact_id,
            )

        audio, cache_key = await artifacts.get_or_create_audio(
            note_id=note_id,
            variant=options.audio_type,
            text=text,
            user_id=current_user.id,
        )
    except ValueError as exc:
        raise HTTPException(
            status_code=422,
            detail=str(exc),
        ) from exc
    except RuntimeError as exc:
        raise HTTPException(
            status_code=502,
            detail=str(exc),
        ) from exc

    return Response(
        content=audio,
        media_type="audio/mpeg",
        headers={
            "X-Artifact-Cache-Key": cache_key,
            "Cache-Control": "private, no-store",
        },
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

@router.post("/{note_id}/reports", status_code=201)
def report_note(
        note_id: str,
        payload: NotesReportCreate,
        current_user: User = Depends(get_current_user),
        service: NoteService = Depends(get_notes_service),
        db: Session = Depends(get_db)
):
    if service.get_note_by_id(note_id) is None:
        raise HTTPException(
            status_code=404,
            detail="Apontamento não encontrado."
        )
    details = payload.details.strip() if payload.details else None
    if details and len(details) > 2000:
        raise HTTPException(
            status_code=422,
            detail="Os detalhes não podem ultrapassar 2000 caracteres."
        )

    report= NoteReport(
        note_id=note_id,
        reporter_id=current_user.id,
        reason=payload.reason,
        details=details,
        status="pending"
    )
    db.add(report)
    db.commit()
    db.refresh(report)
    return {"id": report.id, "status": report.status}
