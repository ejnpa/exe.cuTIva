from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy.orm import Session

from executiva.core.security import get_current_user
from executiva.db.session import get_db
from executiva.moderation.schemas import NoteReportPublic
from executiva.notes.reports import NoteReport
from executiva.users.models import User


router = APIRouter(prefix="/api/moderation", tags=["Moderation"])


def get_current_moderator(
    current_user: User = Depends(get_current_user),
) -> User:
    if current_user.role != "moderator":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Acesso reservado à moderação.",
        )
    return current_user


@router.get("/reports", response_model=list[NoteReportPublic])
def list_reports(
    response: Response,
    report_status: str | None = Query(default=None, alias="status", min_length=1, max_length=20),
    limit: int = Query(default=25, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    _: User = Depends(get_current_moderator),
    db: Session = Depends(get_db),
) -> list[NoteReport]:
    response.headers["Cache-Control"] = "private, no-store"
    query = db.query(NoteReport)
    if report_status is not None:
        query = query.filter(NoteReport.status == report_status)
    return (
        query.order_by(NoteReport.created_at.desc(), NoteReport.id.desc())
        .offset(offset)
        .limit(limit)
        .all()
    )
