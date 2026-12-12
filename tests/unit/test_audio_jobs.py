import asyncio
from types import SimpleNamespace

import pytest
from fastapi import HTTPException
from sqlalchemy import create_engine
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from executiva.artifacts.schemas import AudioRequest
from executiva.artifacts.router import save_artifact
from executiva.artifacts.schemas import SavedArtifactRequest
from executiva.audio.models import AudioJob
from executiva.audio.router import audio_job_file, start_audio_job
from executiva.audio import router as audio_router, worker
from executiva.audio.language import choose_voice
from executiva.db.base import Base


def test_audio_job_starts_pending_and_reuses_identical_request():
    engine = create_engine("sqlite://", poolclass=StaticPool)
    Base.metadata.create_all(engine)
    try:
        notes = SimpleNamespace(get_note_by_id=lambda note_id: object())
        user = SimpleNamespace(id=1)
        options = AudioRequest(audio_type="adapted", summary_cache_key="summary-key")

        with Session(engine) as db:
            first = start_audio_job("note-1", options, db=db, notes=notes, user=user)
            second = start_audio_job("note-1", options, db=db, notes=notes, user=user)

            assert first == second
            assert first["status"] == "pending"
            assert db.query(AudioJob).count() == 1
            assert db.query(AudioJob).one().cache_key is None
    finally:
        engine.dispose()


def test_worker_generates_cached_audio_and_owner_can_read_it(monkeypatch):
    engine = create_engine("sqlite://", poolclass=StaticPool)
    Base.metadata.create_all(engine)

    class Storage:
        def __init__(self):
            self.audio = {}

        def get_cached_audio(self, name):
            return self.audio.get(name)

        def save_cached_audio(self, name, data):
            self.audio[name] = data

    class NotesService:
        def __init__(self, *args):
            pass

        def read_note_content(self, note_id):
            return {"content": "Texto do apontamento."}

    class AudioService:
        def __init__(self, voice="pt-test"):
            self.voice = voice

        async def synthesize(self, text):
            assert text == "Texto do apontamento."
            return b"MP3-de-teste"

    storage = Storage()
    monkeypatch.setattr(worker, "SessionLocal", lambda: Session(engine))
    monkeypatch.setattr(worker, "get_storage_provider", lambda: storage)
    monkeypatch.setattr(worker, "NoteService", NotesService)
    monkeypatch.setattr(worker, "AudioService", AudioService)
    monkeypatch.setattr(worker, "AIService", lambda: SimpleNamespace(provider_id="test", model="test"))
    monkeypatch.setattr(audio_router, "get_storage_provider", lambda: storage)

    try:
        with Session(engine) as db:
            created = start_audio_job(
                "note-1",
                AudioRequest(audio_type="original"),
                db=db,
                notes=SimpleNamespace(get_note_by_id=lambda note_id: object()),
                user=SimpleNamespace(id=1),
            )

        assert worker.claim_job() == created["id"]
        asyncio.run(worker.produce(created["id"]))

        with Session(engine) as db:
            job = db.get(AudioJob, created["id"])
            assert job.status == "ready"
            assert job.cache_key
            response = audio_job_file(created["id"], db=db, user=SimpleNamespace(id=1))
            assert response.body == b"MP3-de-teste"
            assert response.headers["X-Artifact-Cache-Key"] == job.cache_key
            with pytest.raises(HTTPException) as denied:
                audio_job_file(created["id"], db=db, user=SimpleNamespace(id=2))
            assert denied.value.status_code == 404
    finally:
        engine.dispose()


def test_audio_voice_follows_text_or_explicit_choice():
    assert choose_voice("This document explains how the server processes requests.") == (
        "en", "en-US-AriaNeural"
    )
    assert choose_voice("Este documento explica como o servidor processa os pedidos.") == (
        "pt-PT", "pt-PT-DuarteNeural"
    )
    assert choose_voice("Short text", "pt-PT") == (
        "pt-PT", "pt-PT-DuarteNeural"
    )


def test_saving_ready_audio_job_does_not_extract_original_again():
    job = SimpleNamespace(cache_key="ready-key", payload={"audio_type": "adapted"})

    class JobQuery:
        def filter_by(self, **filters):
            assert filters == {
                "id": "job-1", "user_id": 1,
                "note_id": "note-1", "status": "ready",
            }
            return self

        def first(self):
            return job

    class Cache:
        db = SimpleNamespace(query=lambda model: JobQuery())

        def pin(self, user_id, cache_key, storage):
            assert (user_id, cache_key) == (1, "ready-key")
            return SimpleNamespace(id=42)

    notes = SimpleNamespace(
        get_note_by_id=lambda note_id: object(),
        read_note_content=lambda note_id: pytest.fail("Não deve voltar a extrair o PDF"),
    )
    result = asyncio.run(save_artifact(
        SavedArtifactRequest(
            note_id="note-1", kind="audio", variant="adapted",
            audio_job_id="job-1",
        ),
        current_user=SimpleNamespace(id=1),
        notes=notes,
        artifacts=SimpleNamespace(cache=Cache(), storage=object()),
    ))
    assert result.id == 42
