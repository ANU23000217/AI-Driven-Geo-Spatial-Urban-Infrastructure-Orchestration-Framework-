from typing import List
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app import models
from app.database import get_db
from app.routers.complaints import _recompute_pipeline, _complaint_to_out
from app.utils.security import require_roles
from app import schemas

router = APIRouter(prefix="/api/priority", tags=["Priority Engine"])


@router.post("/recompute-all", response_model=List[schemas.ComplaintOut])
def recompute_all_priorities(
    db: Session = Depends(get_db),
    _staff: models.User = Depends(require_roles("admin", "authority")),
):
    """Re-runs the full AI/GIS pipeline for every open complaint - used for
    re-prioritization after new complaints/feedback/hotspots change the
    picture (time pending grows, new hotspots emerge, etc.)."""
    complaints = (
        db.query(models.Complaint)
        .filter(models.Complaint.status.notin_(["closed"]))
        .all()
    )
    updated = []
    for c in complaints:
        c = _recompute_pipeline(db, c)
        updated.append(c)
    updated.sort(key=lambda c: c.priority_score, reverse=True)
    return [_complaint_to_out(c) for c in updated]


@router.get("/queue", response_model=List[schemas.ComplaintOut])
def priority_queue(db: Session = Depends(get_db)):
    complaints = (
        db.query(models.Complaint)
        .filter(models.Complaint.status.notin_(["resolved", "closed"]))
        .order_by(models.Complaint.priority_score.desc())
        .all()
    )
    return [_complaint_to_out(c) for c in complaints]
