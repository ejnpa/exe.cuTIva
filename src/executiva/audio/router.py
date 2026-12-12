import hashlib
import json
import uuid

from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError

from executiva.artifacts.cache_repository import GeneratedCacheRepository
from executiva.artifacts.schemas import AudioRequest
from executiva.audio.models import AudioJob
from executiva.core.config import settings
from executiva.core.dependencies import get_notes_service
from executiva.core.security import get_current_user
from executiva.db.session import get_db
from executiva.notes.service import NoteService
from executiva.storage.factory import get_storage_provider
from executiva.users.models import User

router = APIRouter(prefix="/api", tags=["Audio"])

def public_job(job: AudioJob) -> dict:
    return {
        "id": job.id,
        "status": job.status,
        "message": job.error if job.status == "failed" else None
    }

def owned_job(db: Session, job_id: str, user_id: int) -> AudioJob:
    job = db.query(AudioJob).filter_by(id = job_id, user_id=user_id).first()
    if job is None:
        raise HTTPException(status_code=404, detail="Tarefa não encontrada.")
    return job

@router.post("/notes/{note_id}/audio/jobs", status_code=202)
def start_audio_job(
        note_id: str,
        options: AudioRequest,
        db: Session = Depends(get_db),
        notes: NoteService = Depends(get_notes_service),
        user: User = Depends(get_current_user),
):
    if notes.get_note_by_id(note_id) is None:
        raise HTTPException(status_code=404, detail="Apontamento não encontrado.")

    payload = options.model_dump(mode="json")
    identity = json.dumps(
        [user.id, note_id, payload],
        sort_keys=True,
        separators=(",", ":"),
    )
    request_key = hashlib.sha256(identity.encode("utf-8")).hexdigest()

    job = db.query(AudioJob).filter_by(request_key=request_key).first()

    if job is None:
        job = AudioJob(
            id=str(uuid.uuid4()),
            request_key=request_key,
            user_id=user.id,
            note_id=note_id,
            payload=payload,
            status="pending",
        )
        db.add(job)
        try:
            db.commit()
        except IntegrityError:
            db.rollback()
            job = db.query(AudioJob).filter_by(request_key=request_key).one()

    elif job.status == "failed":
        job.status = "pending"
        job.error = None
        db.commit()
    elif job.status == "ready":
        cache= GeneratedCacheRepository(db, settings.generated_cache_ttl_days)
        entry = cache.get(job.cache_key) if job.cache_key else None
        storage = get_storage_provider()

        if not entry or not entry.blob_name or not storage.get_cached_audio(entry.blob_name):
            job.status = "pending"
            job.cache_key = None
            db.commit()

    return public_job(job)


@router.get("/audio/jobs/{job_id}")
def audio_job_status(
    job_id: str,
    response: Response,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    response.headers["Cache-Control"] = "private, no-store"
    return public_job(owned_job(db, job_id, user.id))


@router.get("/audio/jobs/{job_id}/file")
def audio_job_file(
    job_id: str,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    job = owned_job(db, job_id, user.id)
    if job.status != "ready" or not job.cache_key:
        raise HTTPException(409, "O áudio ainda não está pronto.")

    cache = GeneratedCacheRepository(db, settings.generated_cache_ttl_days)
    entry = cache.get(job.cache_key)
    if not entry or entry.kind != "audio" or not entry.blob_name:
        raise HTTPException(410, "O áudio expirou. Gera-o novamente.")

    data = get_storage_provider().get_cached_audio(entry.blob_name)
    if data is None:
        raise HTTPException(410, "O áudio expirou. Gera-o novamente.")

    return Response(
        content=data,
        media_type="audio/mpeg",
        headers={
            "Cache-Control": "private, no-store",
            "X-Artifact-Cache-Key": job.cache_key,
        },
    )
