from typing import List
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app import models, schemas
from app.database import get_db
from app.utils.geo import geom_to_latlng, haversine_km
from app.routers.complaints import _complaint_to_out
from app.routers.infrastructure import _to_out as _infra_to_out

router = APIRouter(prefix="/api/spatial", tags=["Spatial Queries"])


@router.get("/nearby-complaints", response_model=List[schemas.ComplaintOut])
def nearby_complaints(
    lat: float = Query(...),
    lng: float = Query(...),
    radius_km: float = Query(1.0),
    db: Session = Depends(get_db),
):
    complaints = db.query(models.Complaint).all()
    results = []
    for c in complaints:
        c_lat, c_lng = geom_to_latlng(c.location)
        if haversine_km(lat, lng, c_lat, c_lng) <= radius_km:
            results.append(c)
    results.sort(key=lambda c: c.priority_score, reverse=True)
    return [_complaint_to_out(c) for c in results]


@router.get("/nearby-infrastructure", response_model=List[schemas.InfrastructureOut])
def nearby_infrastructure(
    lat: float = Query(...),
    lng: float = Query(...),
    radius_km: float = Query(1.0),
    db: Session = Depends(get_db),
):
    items = db.query(models.Infrastructure).all()
    results = []
    for i in items:
        i_lat, i_lng = geom_to_latlng(i.location)
        if haversine_km(lat, lng, i_lat, i_lng) <= radius_km:
            results.append(i)
    return [_infra_to_out(i) for i in results]


@router.get("/ward-analysis")
def ward_analysis(db: Session = Depends(get_db)):
    wards = db.query(models.Ward).all()
    output = []
    for w in wards:
        complaints = db.query(models.Complaint).filter(models.Complaint.ward_id == w.id).all()
        total = len(complaints)
        avg_priority = round(sum(c.priority_score for c in complaints) / total, 2) if total else 0
        resolved = sum(1 for c in complaints if c.status in ("resolved", "closed"))
        resolution_rate = round((resolved / total) * 100, 2) if total else 0
        output.append({
            "ward_id": w.id,
            "ward_number": w.ward_number,
            "name": w.name,
            "criticality_score": w.criticality_score,
            "total_complaints": total,
            "avg_priority": avg_priority,
            "resolution_rate": resolution_rate,
        })
    return output
