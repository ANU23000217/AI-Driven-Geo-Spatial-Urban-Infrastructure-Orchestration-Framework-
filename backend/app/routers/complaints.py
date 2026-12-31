from typing import List, Optional
from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import func, cast, Float as SAFloat

from app import models, schemas
from app.database import get_db
from app.utils.geo import make_point, geom_to_latlng, haversine_km
from app.utils.security import get_current_user, require_roles
from app.ml import text_classification, risk_model, priority_engine, explainability, hotspot_detection

router = APIRouter(prefix="/api/complaints", tags=["Complaints"])


def _complaint_to_out(c: models.Complaint) -> schemas.ComplaintOut:
    lat, lng = geom_to_latlng(c.location)
    return schemas.ComplaintOut(
        id=c.id, citizen_id=c.citizen_id, ward_id=c.ward_id, description=c.description,
        image_url=c.image_url, lat=lat, lng=lng, category=c.category,
        classification_model=c.classification_model,
        classification_confidence=c.classification_confidence,
        severity=c.severity, risk_score=c.risk_score, demand_score=c.demand_score,
        location_criticality=c.location_criticality, spatial_impact_score=c.spatial_impact_score,
        time_pending_score=c.time_pending_score, priority_score=c.priority_score,
        priority_level=c.priority_level, department=c.department, status=c.status,
        hotspot_id=c.hotspot_id, created_at=c.created_at, updated_at=c.updated_at,
    )


def _estimate_severity(text: str) -> float:
    """Rule-based severity fallback from keyword intensity - used as an input
    feature to the risk model alongside the AI classification output."""
    high_signal = ["danger", "hazard", "burst", "sparking", "contamina", "sewage", "accident", "critical"]
    med_signal = ["broken", "leak", "damage", "block", "malfunction", "overflow"]
    text_l = text.lower()
    score = 30.0
    score += sum(15 for w in high_signal if w in text_l)
    score += sum(8 for w in med_signal if w in text_l)
    return min(100.0, score)


def _recompute_pipeline(db: Session, complaint: models.Complaint):
    """Runs the full AI/GIS pipeline for one complaint:
    classification -> severity -> risk -> demand -> location criticality ->
    spatial impact -> time pending -> priority -> explanation/recommendation.
    """
    lat, lng = geom_to_latlng(complaint.location)

    # 1. AI Classification
    try:
        cls = text_classification.classify_complaint(complaint.description)
        complaint.category = cls["category"]
        complaint.classification_model = cls["model_used"]
        complaint.classification_confidence = cls["confidence"]
    except RuntimeError:
        complaint.category = complaint.category or "uncategorized"
        complaint.classification_model = "none"
        complaint.classification_confidence = 0.0

    # 2. Severity (rule-based estimate from text)
    complaint.severity = _estimate_severity(complaint.description)

    # 3. Ward / location criticality
    ward = db.query(models.Ward).filter(models.Ward.id == complaint.ward_id).first()
    complaint.location_criticality = ward.criticality_score if ward else 50.0

    # 4. Demand score = nearby complaints of the same category within 500m
    all_complaints = db.query(models.Complaint).filter(models.Complaint.id != complaint.id).all()
    nearby_points = []
    for other in all_complaints:
        o_lat, o_lng = geom_to_latlng(other.location)
        if other.category == complaint.category and haversine_km(lat, lng, o_lat, o_lng) <= 0.5:
            nearby_points.append((o_lat, o_lng))
    complaint.demand_score = priority_engine.demand_score(len(nearby_points))

    # 5. Risk prediction
    age_days = (datetime.utcnow() - complaint.created_at).days if complaint.created_at else 0
    try:
        risk_out = risk_model.predict_risk(
            complaint.category, complaint.severity, complaint.location_criticality, age_days
        )
        complaint.risk_score = risk_out["risk_score"]
    except RuntimeError:
        complaint.risk_score = complaint.severity  # fallback before training

    # 6. Spatial impact from existing hotspots
    hotspots = db.query(models.Hotspot).all()
    if hotspots:
        import pandas as pd
        hotspot_rows = []
        for h in hotspots:
            from geoalchemy2.shape import to_shape
            boundary_wkt = to_shape(h.boundary).wkt if h.boundary is not None else None
            if boundary_wkt:
                hotspot_rows.append({"risk_level": h.risk_level, "boundary_wkt": boundary_wkt})
        hotspots_df = pd.DataFrame(hotspot_rows)
        complaint.spatial_impact_score = hotspot_detection.spatial_impact_score(lat, lng, hotspots_df)
    else:
        complaint.spatial_impact_score = 0.0

    # 7. Time pending
    complaint.time_pending_score = priority_engine.time_pending_score(
        complaint.created_at or datetime.utcnow()
    )

    # 8. Priority + explanation
    explanation = explainability.generate_explanation(
        complaint.category, complaint.risk_score, complaint.severity, complaint.demand_score,
        complaint.location_criticality, complaint.spatial_impact_score, complaint.time_pending_score,
    )
    complaint.priority_score = explanation["priority_score"]
    complaint.priority_level = explanation["priority_level"]
    complaint.department = explanation["recommended_department"]
    if complaint.status == "submitted":
        complaint.status = "classified"

    # 9. Persist recommendation record
    rec = models.Recommendation(
        complaint_id=complaint.id,
        recommended_department=explanation["recommended_department"],
        recommended_action=explanation["recommended_action"],
        explanation={
            "text": explanation["explanation_text"],
            "feature_contributions": explanation["feature_contributions"],
        },
        confidence=explanation["confidence"],
    )
    db.add(rec)
    db.add(complaint)
    db.commit()
    db.refresh(complaint)
    return complaint


@router.post("", response_model=schemas.ComplaintOut, status_code=201)
def submit_complaint(
    payload: schemas.ComplaintCreate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    ward_id = payload.ward_id or current_user.ward_id
    complaint = models.Complaint(
        citizen_id=current_user.id,
        ward_id=ward_id,
        description=payload.description,
        image_url=payload.image_url,
        location=make_point(payload.lat, payload.lng),
        status="submitted",
    )
    db.add(complaint)
    db.commit()
    db.refresh(complaint)

    complaint = _recompute_pipeline(db, complaint)
    return _complaint_to_out(complaint)


@router.get("", response_model=List[schemas.ComplaintOut])
def list_complaints(
    status_filter: Optional[str] = None,
    category: Optional[str] = None,
    ward_id: Optional[int] = None,
    priority_level: Optional[str] = None,
    mine: bool = False,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    q = db.query(models.Complaint)
    if mine or current_user.role == "citizen":
        q = q.filter(models.Complaint.citizen_id == current_user.id)
    if status_filter:
        q = q.filter(models.Complaint.status == status_filter)
    if category:
        q = q.filter(models.Complaint.category == category)
    if ward_id:
        q = q.filter(models.Complaint.ward_id == ward_id)
    if priority_level:
        q = q.filter(models.Complaint.priority_level == priority_level)
    complaints = q.order_by(models.Complaint.priority_score.desc()).all()
    return [_complaint_to_out(c) for c in complaints]


@router.get("/{complaint_id}", response_model=schemas.ComplaintOut)
def get_complaint(complaint_id: int, db: Session = Depends(get_db)):
    c = db.query(models.Complaint).filter(models.Complaint.id == complaint_id).first()
    if not c:
        raise HTTPException(status_code=404, detail="Complaint not found")
    return _complaint_to_out(c)


@router.post("/{complaint_id}/reclassify", response_model=schemas.ComplaintOut)
def reclassify_complaint(
    complaint_id: int,
    db: Session = Depends(get_db),
    _staff: models.User = Depends(require_roles("admin", "authority")),
):
    c = db.query(models.Complaint).filter(models.Complaint.id == complaint_id).first()
    if not c:
        raise HTTPException(status_code=404, detail="Complaint not found")
    c = _recompute_pipeline(db, c)
    return _complaint_to_out(c)


@router.patch("/{complaint_id}/status", response_model=schemas.ComplaintOut)
def update_status(
    complaint_id: int,
    payload: schemas.ComplaintStatusUpdate,
    db: Session = Depends(get_db),
    _staff: models.User = Depends(require_roles("admin", "authority")),
):
    c = db.query(models.Complaint).filter(models.Complaint.id == complaint_id).first()
    if not c:
        raise HTTPException(status_code=404, detail="Complaint not found")

    valid_statuses = {"submitted", "classified", "assigned", "in_progress", "resolved", "closed", "reopened"}
    if payload.status not in valid_statuses:
        raise HTTPException(status_code=400, detail="Invalid status")

    c.status = payload.status
    if payload.status == "resolved":
        c.resolved_at = datetime.utcnow()
    db.add(c)
    db.commit()
    db.refresh(c)
    return _complaint_to_out(c)


@router.get("/{complaint_id}/recommendations", response_model=List[schemas.RecommendationOut])
def get_recommendations(complaint_id: int, db: Session = Depends(get_db)):
    recs = (
        db.query(models.Recommendation)
        .filter(models.Recommendation.complaint_id == complaint_id)
        .order_by(models.Recommendation.created_at.desc())
        .all()
    )
    return recs
