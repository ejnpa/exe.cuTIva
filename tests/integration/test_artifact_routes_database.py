from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from executiva.artifacts.cache_repository import GeneratedCacheRepository
from executiva.artifacts.models import GeneratedCache, SavedArtifact
from executiva.artifacts.router import router as library_router
from executiva.artifacts.service import GeneratedArtifactService
from executiva.core.dependencies import get_generated_artifact_service, get_notes_service, get_cache_repository
from executiva.core.security import get_current_user
from executiva.db.base import Base
from executiva.notes.models import Notes
from executiva.notes.repository import NotesRepository
from executiva.notes.router import router as notes_router
from executiva.notes.service import NoteService
from executiva.storage.factory import get_storage_provider
from executiva.users.models import User


class NotesService:
    def __init__(self, note):
        self.note = note

    def get_note_by_id(self, note_id):
        return self.note if note_id == self.note.id else None

    def read_note_content(self, note_id):
        if note_id != self.note.id:
            return None
        return {"title": self.note.title, "content": "Texto original do apontamento."}


class AIService:
    provider_id = "test"
    model = "test/model"

    def __init__(self):
        self.calls = 0

    def summarize(self, text, options):
        self.calls += 1
        return "**Resumo** do apontamento."


class AudioService:
    voice = "pt-test"

    async def synthesize(self, text):
        assert text == "Resumo do apontamento."
        return b"MP3-de-teste"


class Storage:
    def __init__(self):
        self.audio = {}
        self.library_audio = {}
        self.deleted_files = []

    def get_cached_audio(self, name):
        return self.audio.get(name)

    def save_cached_audio(self, name, data):
        self.audio[name] = data

    def delete_cached_audio(self, name):
        self.audio.pop(name, None)

    def save_library_audio(self, name, data):
        self.library_audio[name] = data

    def get_library_audio(self, name):
        return self.library_audio.get(name)

    def delete_library_audio(self, name):
        self.library_audio.pop(name, None)

    def delete_file_from_storage(self, name):
        self.deleted_files.append(name)


def test_summary_audio_and_explicit_library_save_with_database():
    engine = create_engine(
        "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool,
    )
    @event.listens_for(engine, "connect")
    def enable_foreign_keys(connection, _record):
        connection.execute("PRAGMA foreign_keys=ON")

    Base.metadata.create_all(engine)
    try:
        with Session(engine) as db:
            user_b = User(username="Estudante B", email="student-b@example.pt", password="hash")
            user_a = User(username="Estudante A", email="student-a@example.pt", password="hash")
            note = Notes(
                id="note-1", title="Teste", school="EST", course="Curso",
                year="1", subject="Disciplina", author=user_b.email,
                file_url="https://storage.example/note-1.pdf",
                thumbnail_url="https://storage.example/thumb_note-1.png",
            )
            db.add_all([user_b, user_a, note])
            db.commit()

            cache = GeneratedCacheRepository(db, ttl_days=7)
            storage = Storage()
            ai = AIService()
            artifacts = GeneratedArtifactService(cache, storage, ai, AudioService(), 7)
            app = FastAPI()
            app.include_router(notes_router)
            app.include_router(library_router)
            current_user = user_b
            app.dependency_overrides[get_current_user] = lambda: current_user
            app.dependency_overrides[get_notes_service] = lambda: NotesService(note)
            app.dependency_overrides[get_generated_artifact_service] = lambda: artifacts
            app.dependency_overrides[get_cache_repository] = lambda: cache
            app.dependency_overrides[get_storage_provider] = lambda: storage

            with TestClient(app) as client:
                summary = client.post("/api/notes/note-1/summary", json={})
                assert summary.status_code == 200, summary.text
                summary_key = summary.json()["cache_key"]
                assert summary.json()["text"] == "**Resumo** do apontamento."
                assert db.query(GeneratedCache).count() == 1
                assert client.get("/api/library").json() == []

                saved_by_b = client.post("/api/library/save", json={
                    "note_id": note.id, "kind": "summary", "variant": "adapted",
                    "cache_key": summary_key,
                })
                assert saved_by_b.status_code == 200, saved_by_b.text
                assert len(client.get("/api/library").json()) == 1

                current_user = user_a
                assert client.get("/api/library").json() == []
                summary_for_a = client.post("/api/notes/note-1/summary", json={})
                assert summary_for_a.status_code == 200, summary_for_a.text
                assert summary_for_a.json() == summary.json()
                assert ai.calls == 1
                assert db.query(GeneratedCache).count() == 1
                assert client.get("/api/library").json() == []
                private_summary = client.post("/api/notes/note-1/audio", json={
                    "audio_type": "adapted",
                    "summary_artifact_id": saved_by_b.json()["id"],
                })
                assert private_summary.status_code == 422

                audio = client.post("/api/notes/note-1/audio", json={
                    "audio_type": "adapted", "summary_cache_key": summary_key,
                })
                assert audio.status_code == 200, audio.text
                audio_key = audio.headers["X-Artifact-Cache-Key"]
                assert audio.content == b"MP3-de-teste"
                assert db.query(GeneratedCache).count() == 2
                assert client.get("/api/library").json() == []

                saved_summary = client.post("/api/library/save", json={
                    "note_id": note.id, "kind": "summary", "variant": "adapted",
                    "cache_key": summary_key,
                })
                assert saved_summary.status_code == 200, saved_summary.text
                saved_audio = client.post("/api/library/save", json={
                    "note_id": note.id, "kind": "audio", "variant": "adapted",
                    "cache_key": audio_key, "summary_cache_key": summary_key,
                })
                assert saved_audio.status_code == 200, saved_audio.text
                assert db.query(SavedArtifact).count() == 3
                assert len(client.get("/api/library").json()) == 2
                assert client.get(
                    f"/api/library/audio/{saved_audio.json()['id']}"
                ).content == b"MP3-de-teste"
                current_user = user_b
                assert len(client.get("/api/library").json()) == 1
                assert client.get(
                    f"/api/library/audio/{saved_audio.json()['id']}"
                ).status_code == 404

                app.dependency_overrides[get_notes_service] = lambda: NoteService(
                    NotesRepository(db), storage,
                )
                permanent_name = db.get(SavedArtifact, saved_audio.json()["id"]).blob_name
                permanent_audio = storage.library_audio.pop(permanent_name)
                blocked = client.delete("/api/notes/note-1")
                assert blocked.status_code == 409
                assert db.query(Notes).count() == 1
                storage.library_audio[permanent_name] = permanent_audio

                deleted = client.delete("/api/notes/note-1")
                assert deleted.status_code == 200, deleted.text
                assert db.query(Notes).count() == 0
                assert db.query(GeneratedCache).count() == 0
                assert db.query(SavedArtifact).count() == 3
                assert set(storage.deleted_files) == {
                    "note-1.pdf", "thumb_note-1.png",
                }
                assert storage.audio == {}
                assert all(
                    item["original_available"] is False
                    for item in client.get("/api/library").json()
                )

                current_user = user_a
                saved_for_a = client.get("/api/library").json()
                assert len(saved_for_a) == 2
                assert all(item["original_available"] is False for item in saved_for_a)
                assert any(item["result_text"] == "**Resumo** do apontamento." for item in saved_for_a)
                assert client.get(
                    f"/api/library/audio/{saved_audio.json()['id']}"
                ).content == b"MP3-de-teste"
    finally:
        engine.dispose()


def test_backfill_copies_legacy_audio_once(monkeypatch):
    from scripts import backfill_library_audio

    engine = create_engine("sqlite://", poolclass=StaticPool)
    Base.metadata.create_all(engine)
    try:
        with Session(engine) as db:
            user = User(username="Estudante", email="legacy@example.pt", password="hash")
            db.add(user)
            db.flush()
            db.add(SavedArtifact(
                user_id=user.id,
                cache_key="a" * 64,
                note_id="old-note",
                note_title="Apontamento antigo",
                kind="audio",
                variant="adapted",
                source_hash="b" * 64,
                blob_name="old-cache.mp3",
            ))
            db.commit()

        storage = Storage()
        storage.audio["old-cache.mp3"] = b"MP3-antigo"
        monkeypatch.setattr(backfill_library_audio, "SessionLocal", lambda: Session(engine))
        monkeypatch.setattr(backfill_library_audio, "get_storage_provider", lambda: storage)

        backfill_library_audio.main()
        backfill_library_audio.main()

        with Session(engine) as db:
            saved = db.query(SavedArtifact).one()
            assert saved.blob_name != "old-cache.mp3"
            assert storage.get_library_audio(saved.blob_name) == b"MP3-antigo"
            assert len(storage.library_audio) == 1
    finally:
        engine.dispose()
