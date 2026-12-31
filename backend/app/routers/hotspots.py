from typing import List, Optional
import pandas as pd
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from geoalchemy2.shape import to_shape
from shapely import wkt as shapely_wkt
from shapely.geometry import mapping

from app import models, schemas
from app.database import get_db
from app.utils.geo import make_point, geom_to_latlng
from app.utils.security import require_roles
from app.ml import hotspot_detection

router = APIRouter(prefix="/api/hotspots", tags=["Hotspots"])


def _hotspot_to_out(h: models.Hotspot) -> schemas.HotspotOut:
    lat = lng = None
    if h.centroid is not None:
        lat, lng = geom_to_latlng(h.centroid)
    boundary_geojson = mapping(to_shape(h.boundary)) if h.boundary is not None else None
    return schemas.HotspotOut(
        id=h.id, cluster_label=h.cluster_label, category=h.category,
        complaint_count=h.complaint_count, centroid_lat=lat, centroid_lng=lng,
        boundary_geojson=boundary_geojson, risk_level=h.risk_level,
        avg_priority=h.avg_priority, generated_at=h.generated_at,
    )


@router.get("", response_model=List[schemas.HotspotOut])
def list_hotspots(db: Session = Depends(get_db)):
    hotspots = db.query(models.Hotspot).all()
    return [_hotspot_to_out(h) for h in hotspots]


@router.post("/detect", response_model=List[schemas.HotspotOut])
def detect_hotspots(
    eps_km: float = 0.35,
    min_samples: int = 4,
    db: Session = Depends(get_db),
    _staff: models.User = Depends(require_roles("admin", "authority")),
):
    complaints = db.query(models.Complaint).all()
    rows = []
    for c in complaints:
        lat, lng = geom_to_latlng(c.location)
        rows.append({
            "id": c.id, "lat": lat, "lng": lng,
            "category": c.category, "priority_score": c.priority_score or 0,
        })
    df = pd.DataFrame(rows)
    detected = hotspot_detection.detect_hotspots(df, eps_km=eps_km, min_samples=min_samples)

    # Clear old hotspot links + rows, then persist fresh ones
    db.query(models.Complaint).update({models.Complaint.hotspot_id: None})
    db.query(models.Hotspot).delete()
    db.commit()

    created = []
    for _, row in detected.iterrows():
        centroid = make_point(row["centroid_lat"], row["centroid_lng"])
        boundary_shape = shapely_wkt.loads(row["boundary_wkt"])
        from geoalchemy2.shape import from_shape
        boundary = from_shape(boundary_shape, srid=4326)

        hotspot = models.Hotspot(
            cluster_label=row["cluster_label"],
            category=row["category"],
            complaint_count=row["complaint_count"],
            centroid=centroid,
            boundary=boundary,
            risk_level=row["risk_level"],
            avg_priority=row["avg_priority"],
        )
        db.add(hotspot)
        db.commit()
        db.refresh(hotspot)

        for member_id in row["member_ids"]:
            member = db.query(models.Complaint).filter(models.Complaint.id == member_id).first()
            if member:
                member.hotspot_id = hotspot.id
                db.add(member)
        db.commit()
        created.append(hotspot)

    return [_hotspot_to_out(h) for h in created]
