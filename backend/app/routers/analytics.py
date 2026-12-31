import pandas as pd
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app import models
from app.database import get_db
from app.utils.geo import geom_to_latlng
from app.ml import trend_analysis

router = APIRouter(prefix="/api/analytics", tags=["Analytics"])


@router.get("/kpis")
def kpis(db: Session = Depends(get_db)):
    complaints = db.query(models.Complaint).all()
    total = len(complaints)
    resolved = sum(1 for c in complaints if c.status in ("resolved", "closed"))
    critical = sum(1 for c in complaints if c.priority_level == "Critical")
    high = sum(1 for c in complaints if c.priority_level == "High")
    avg_priority = round(sum(c.priority_score for c in complaints) / total, 2) if total else 0
    resolution_rate = round((resolved / total) * 100, 2) if total else 0

    hotspot_count = db.query(models.Hotspot).count()

    by_status = {}
    for c in complaints:
        by_status[c.status] = by_status.get(c.status, 0) + 1

    by_category = {}
    for c in complaints:
        cat = c.category or "uncategorized"
        by_category[cat] = by_category.get(cat, 0) + 1

    return {
        "total_complaints": total,
        "resolved_complaints": resolved,
        "resolution_rate": resolution_rate,
        "critical_count": critical,
        "high_count": high,
        "avg_priority_score": avg_priority,
        "hotspot_count": hotspot_count,
        "by_status": by_status,
        "by_category": by_category,
    }


@router.get("/trends")
def trends(db: Session = Depends(get_db)):
    complaints = db.query(models.Complaint).all()
    rows = []
    for c in complaints:
        lat, lng = geom_to_latlng(c.location)
        rows.append({
            "id": c.id, "category": c.category, "created_at": c.created_at,
            "priority_score": c.priority_score, "ward_number": c.ward_id,
        })
    df = pd.DataFrame(rows)

    daily = trend_analysis.daily_trend(df) if not df.empty else pd.DataFrame()
    category = trend_analysis.category_trend(df) if not df.empty else pd.DataFrame()

    return {
        "daily": daily.assign(date=daily["date"].astype(str)).to_dict(orient="records") if not daily.empty else [],
        "by_category": category.to_dict(orient="records") if not category.empty else [],
    }


@router.get("/risk-zones")
def risk_zones(db: Session = Depends(get_db)):
    hotspots = db.query(models.Hotspot).filter(models.Hotspot.risk_level == "High").all()
    return [
        {
            "id": h.id, "category": h.category, "complaint_count": h.complaint_count,
            "avg_priority": h.avg_priority, "risk_level": h.risk_level,
        }
        for h in hotspots
    ]
