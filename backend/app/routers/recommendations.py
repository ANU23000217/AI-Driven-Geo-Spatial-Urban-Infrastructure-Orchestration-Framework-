from typing import List
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app import models, schemas
from app.database import get_db

router = APIRouter(prefix="/api/recommendations", tags=["Recommendations"])


@router.get("", response_model=List[schemas.RecommendationOut])
def list_recommendations(db: Session = Depends(get_db), limit: int = 50):
    recs = (
        db.query(models.Recommendation)
        .order_by(models.Recommendation.created_at.desc())
        .limit(limit)
        .all()
    )
    return recs
