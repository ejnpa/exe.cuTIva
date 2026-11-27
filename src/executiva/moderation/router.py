from datetime import datetime, timezone
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session


from executiva.core.security import get_current_moderator, get_current_user
from executiva.db.session import get_db
from executiva.users.models import User
from executiva.notes.models import Notes
from executiva.moderation.models import NoteReport
from executiva.moderation.schemas import NoteReportCreate, NoteReportDecision

router = APIRouter(prefix="/api", tags=["Moderation"])


@router.post("/notes/{note_id}/reports", status_code=status.HTTP_201_CREATED)
def create_note_report(
    note_id: str,
    payload: NoteReportCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    note = db.query(Notes).filter(Notes.id == note_id).first()
    if note is None or note.visibility_status == "removed":
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Apontamento não encontrado")

    if note.author == current_user.email:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Não podes denunciar o teu próprio apontamento.")

    existing_open_report = (
        db.query(NoteReport)
        .filter(
            NoteReport.note_id == note_id,
            NoteReport.reporter_id == current_user.id,
            NoteReport.status.in_(["pending", "in_review"])
        )
        .first()
    )
    if existing_open_report:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Já tens uma denúncia aberta para este apontamento.")

    report = NoteReport(
        note_id=note_id,
        reporter_id=current_user.id,
        reason=payload.reason,
        details=payload.details,
        status="pending"
    )
    db.add(report)
    db.commit()
    db.refresh(report)

    return {
        "id": report.id,
        "note_id": report.note_id,
        "reason": report.reason,
        "status": report.status,
        "created_at": report.created_at,
    }


@router.get("/moderation/reports")
def list_reports(
        report_status: Literal["pending", "in_review", "resolved", "dismissed"] = "pending",
        _moderator: User = Depends(get_current_moderator),
        db: Session = Depends(get_db)
):
    reports = (
        db.query(NoteReport)
        .filter(NoteReport.status == report_status)
        .order_by(NoteReport.created_at.asc())
        .all()
    )

    return[
        {
            "id": report.id,
            "note_id": report.note_id,
            "reason": report.reason,
            "details": report.details,
            "status": report.status,
            "created_at": report.created_at,
            "reporter_id": report.reporter_id,
            "moderator_id": report.moderator_id,
            "decision": report.decision,
            "decision_note": report.decision_note,
            "resolved_at":report.resolved_at,
            "note": (
                {
                    "title": report.note.title,
                    "author": report.note.author,
                    "visibility_status": report.note.visibility_status,
                }
                if report.note else None
            ),
        }
        for report in reports
    ]

@router.patch("/moderation/reports/{report_id}")
def decide_report(
        report_id: str,
        payload: NoteReportDecision,
        moderator: User = Depends(get_current_moderator),
        db: Session = Depends(get_db)
):
    report = (
        db.query(NoteReport)
        .filter(NoteReport.id == report_id)
        .first()
    )
    if report is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Denúncia não encontrada.")

    now = datetime.now(timezone.utc)

    if payload.decision == "dismiss":
        report.status = "dismissed"
        note = db.query(Notes).filter(Notes.id == report.note_id).first()
    else:
        note = db.query(Notes).filter(Notes.id == report.note_id).first()
        if note is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Apontamento não encontrado.")
        if payload.decision == "hide":
            note.visibility_status = "hidden"
        elif payload.decision == "remove":
            note.visibility_status = "removed"
        elif payload.decision == "restore":
            note.visibility_status = "visible"
        report.status = "resolved"

    report.moderator_id = moderator.id
    report.decision = payload.decision
    report.decision_note = payload.decision_note
    report.resolved_at = now

    db.commit()

    return {
        "report_id": report.id,
        "report_status": report.status,
        "decision": report.decision,
        "note_visibility_status": note.visibility_status if note else None,
    }
