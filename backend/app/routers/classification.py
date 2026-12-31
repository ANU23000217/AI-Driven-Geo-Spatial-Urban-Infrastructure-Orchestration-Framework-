from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from app.ml import text_classification

router = APIRouter(prefix="/api/classification", tags=["Classification"])


class ClassifyRequest(BaseModel):
    text: str


@router.post("/predict")
def predict_category(payload: ClassifyRequest):
    try:
        return text_classification.classify_complaint(payload.text)
    except RuntimeError as e:
        raise HTTPException(status_code=409, detail=str(e))
