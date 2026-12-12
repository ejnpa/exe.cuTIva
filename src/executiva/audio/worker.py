import asyncio
import logging

from executiva.ai.service import AIService
from executiva.artifacts.cache_repository import GeneratedCacheRepository
from executiva.artifacts.schemas import AudioRequest, SummaryOptions
from executiva.artifacts.service import GeneratedArtifactService
from executiva.audio.models import AudioJob
from executiva.audio.service import AudioService
from executiva.core.config import settings
from executiva.db.session import SessionLocal
from executiva.notes.repository import NotesRepository
from executiva.notes.service import NoteService
from executiva.storage.factory import get_storage_provider
from executiva.audio.language import choose_voice

import executiva.notes.models
import executiva.users.models

log = logging.getLogger(__name__)

def claim_job() -> str | None:
    with SessionLocal() as db:
        job = (
            db.query(AudioJob)
            .filter(AudioJob.status == "pending")
            .order_by(AudioJob.created_at)
            .with_for_update(skip_locked=True)
            .first()
        )
        if job is None:
            return None

        job.status = "running"
        job.error = None
        db.commit()
        return job.id

def mark_failed(job_id: str):
    with SessionLocal() as db:
        job = db.get(AudioJob, job_id)
        if job is not None:
            job.status = "failed"
            job.error = "Não foi possivel gerar o audio. Tenta novamente."
            db.commit()


async def produce(job_id: str):
    with SessionLocal() as db:
        job = db.get(AudioJob, job_id)
        if job is None:
            return

        request = AudioRequest.model_validate(job.payload)
        options = SummaryOptions.model_validate(request.model_dump())
        storage = get_storage_provider()
        notes = NoteService(NotesRepository(db), storage)
        artifacts = GeneratedArtifactService(
            cache=GeneratedCacheRepository(db, settings.generated_cache_ttl_days),
            storage=storage,
            ai_service=AIService(),
            audio_service=AudioService(),
            ttl_days=settings.generated_cache_ttl_days,
        )

        note_data = notes.read_note_content(job.note_id)
        if not note_data or not note_data.get("content", "").strip():
            raise ValueError("Não há texto para gerar áudio.")

        original_text = note_data["content"]
        text = original_text

        if request.audio_type == "adapted":
            text = artifacts.summary_text_for_audio(
                note_id=job.note_id,
                original_text=original_text,
                options=options,
                user_id=job.user_id,
                summary_cache_key=request.summary_cache_key,
                summary_artifact_id=request.summary_artifact_id,
            )

        language, voice = choose_voice(text, request.audio_language)
        artifacts.audio_service = AudioService(voice)
        _, cache_key = await artifacts.get_or_create_audio(
            note_id=job.note_id,
            variant=request.audio_type,
            text=text,
            user_id=job.user_id,
        )

        job.language = language
        job.voice = voice
        job.status = "ready"
        job.cache_key = cache_key
        job.error = None
        db.commit()


async def main():
    logging.basicConfig(level=logging.INFO)

    # Neste desenho há apenas uma instância do worker. Ao reiniciar,
    # retoma tarefas interrompidas; a geração reutiliza a cache se já terminou.
    with SessionLocal() as db:
        db.query(AudioJob).filter(AudioJob.status == "running").update(
            {"status": "pending"}
        )
        db.commit()

    while True:
        job_id = claim_job()
        if job_id is None:
            await asyncio.sleep(2)
            continue

        try:
            await asyncio.wait_for(produce(job_id), timeout=600)
        except Exception:
            log.exception("Falha na tarefa de áudio %s", job_id)
            mark_failed(job_id)


if __name__ == "__main__":
    asyncio.run(main())
