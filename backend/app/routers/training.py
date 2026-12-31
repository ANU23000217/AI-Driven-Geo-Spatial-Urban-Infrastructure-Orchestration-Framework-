from datetime import datetime
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app import models
from app.database import get_db
from app.utils.security import require_roles
from app.ml import data_generator, text_classification, risk_model

router = APIRouter(prefix="/api/training", tags=["Model Training"])


@router.post("/run")
def run_training(
    n_samples: int = 220,
    db: Session = Depends(get_db),
    _staff: models.User = Depends(require_roles("admin")),
):
    """Generates (or reuses) synthetic training data, trains all
    classification and risk models, evaluates them, auto-selects the best
    of each, and persists everything to disk for inference."""
    df = data_generator.generate_complaints(n=n_samples)

    classification_report = text_classification.train_classification_models(df)
    risk_report = risk_model.train_risk_models(df)

    return {
        "classification_models": classification_report["models"],
        "best_classification_model": classification_report["best_model"],
        "risk_models": risk_report["models"],
        "best_risk_model": risk_report["best_model"],
        "training_samples": len(df),
        "trained_at": datetime.utcnow().isoformat(),
    }


@router.get("/status")
def training_status():
    vec, model, meta = text_classification.load_classification_artifacts()
    risk_artifacts = risk_model.load_risk_artifacts()
    return {
        "classification_ready": vec is not None,
        "risk_ready": risk_artifacts is not None,
        "best_classification_model": (meta or {}).get("best_model"),
        "best_risk_model": (risk_artifacts or {}).get("meta", {}).get("best_model"),
    }
