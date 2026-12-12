from datetime import datetime, timezone

from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from executiva.core.security import get_current_user
from executiva.db.base import Base
from executiva.db.session import get_db
from executiva.moderation.router import router
from executiva.notes.models import Notes
from executiva.notes.reports import NoteReport
from executiva.users.models import User


def test_reports_require_moderator_and_support_status_filter():
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Base.metadata.create_all(engine)
    with Session(engine) as db:
        student = User(username="Estudante", email="student@example.pt", password="hash", role="student")
        moderator = User(username="Moderador", email="moderator@example.pt", password="hash", role="moderator")
        db.add_all([student, moderator])
        db.flush()
        note = Notes(
            id="note-1", title="Teste", school="EST", course="Curso",
            year="1", subject="Disciplina", author=student.email, file_url="test.pdf",
        )
        db.add(note)
        db.add_all([
            NoteReport(id="report-1", note_id=note.id, reporter_id=student.id,
                       reason="other", status="pending", created_at=datetime.now(timezone.utc)),
            NoteReport(id="report-2", note_id=note.id, reporter_id=student.id,
                       reason="other", status="resolved", created_at=datetime.now(timezone.utc)),
        ])
        db.commit()

        app = FastAPI()
        app.include_router(router)
        app.dependency_overrides[get_db] = lambda: db
        with TestClient(app) as client:
            assert client.get("/api/moderation/reports").status_code == 401

            app.dependency_overrides[get_current_user] = lambda: student
            assert client.get("/api/moderation/reports").status_code == 403

            app.dependency_overrides[get_current_user] = lambda: moderator
            response = client.get("/api/moderation/reports?status=pending&limit=1&offset=0")
            assert response.status_code == 200
            assert response.headers["cache-control"] == "private, no-store"
            assert [item["id"] for item in response.json()] == ["report-1"]
            assert len(client.get("/api/moderation/reports").json()) == 2
    engine.dispose()
