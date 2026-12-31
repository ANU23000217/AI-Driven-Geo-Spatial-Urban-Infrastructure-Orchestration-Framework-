from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from app.ml import risk_model

router = APIRouter(prefix="/api/risk", tags=["Risk Prediction"])


class RiskRequest(BaseModel):
    category: str
    severity: float
    ward_criticality: float
    age_days: int = 0


@router.post("/predict")
def predict(payload: RiskRequest):
    try:
        return risk_model.predict_risk(
            payload.category, payload.severity, payload.ward_criticality, payload.age_days
        )
    except RuntimeError as e:
        raise HTTPException(status_code=409, detail=str(e))
