from typing import List
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app import models, schemas
from app.database import get_db
from app.utils.security import get_current_user
from app.routers.complaints import _recompute_pipeline

router = APIRouter(prefix="/api/feedback", tags=["Feedback"])


@router.post("", response_model=schemas.FeedbackOut, status_code=201)
def submit_feedback(
    payload: schemas.FeedbackCreate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    complaint = db.query(models.Complaint).filter(models.Complaint.id == payload.complaint_id).first()
    if not complaint:
        raise HTTPException(status_code=404, detail="Complaint not found")

    reopened = False
    fb = models.Feedback(
        complaint_id=payload.complaint_id,
        citizen_id=current_user.id,
        rating=payload.rating,
        satisfied=payload.satisfied,
        comments=payload.comments,
        reopened=reopened,
    )

    # Automatic re-prioritization: if the citizen is dissatisfied with a
    # "resolved" complaint, reopen it and re-run the AI/GIS pipeline so it
    # regains an appropriate priority score instead of vanishing from queues.
    if not payload.satisfied and complaint.status in ("resolved", "closed"):
        complaint.status = "reopened"
        complaint.resolved_at = None
        fb.reopened = True
        db.add(complaint)
        db.commit()
        db.refresh(complaint)
        _recompute_pipeline(db, complaint)

    db.add(fb)
    db.commit()
    db.refresh(fb)
    return fb


@router.get("/complaint/{complaint_id}", response_model=List[schemas.FeedbackOut])
def feedback_for_complaint(complaint_id: int, db: Session = Depends(get_db)):
    return (
        db.query(models.Feedback)
        .filter(models.Feedback.complaint_id == complaint_id)
        .order_by(models.Feedback.created_at.desc())
        .all()
    )
