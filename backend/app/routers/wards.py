from typing import List
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from geoalchemy2.shape import to_shape
from shapely.geometry import mapping

from app import models, schemas
from app.database import get_db
from app.utils.geo import make_point
from app.utils.security import require_roles

router = APIRouter(prefix="/api/wards", tags=["Wards"])


def _ward_to_out(w: models.Ward) -> schemas.WardOut:
    return schemas.WardOut(
        id=w.id,
        name=w.name,
        ward_number=w.ward_number,
        population=w.population,
        criticality_score=w.criticality_score,
    )


@router.get("", response_model=List[schemas.WardOut])
def list_wards(db: Session = Depends(get_db)):
    wards = db.query(models.Ward).order_by(models.Ward.ward_number).all()
    return [_ward_to_out(w) for w in wards]


@router.get("/{ward_id}/geojson")
def ward_geojson(ward_id: int, db: Session = Depends(get_db)):
    ward = db.query(models.Ward).filter(models.Ward.id == ward_id).first()
    if not ward:
        raise HTTPException(status_code=404, detail="Ward not found")
    boundary = mapping(to_shape(ward.boundary)) if ward.boundary is not None else None
    centroid = mapping(to_shape(ward.centroid)) if ward.centroid is not None else None
    return {
        "id": ward.id,
        "name": ward.name,
        "ward_number": ward.ward_number,
        "criticality_score": ward.criticality_score,
        "boundary": boundary,
        "centroid": centroid,
    }


@router.post("", response_model=schemas.WardOut, status_code=201)
def create_ward(
    payload: schemas.WardCreate,
    db: Session = Depends(get_db),
    _admin: models.User = Depends(require_roles("admin")),
):
    ward = models.Ward(
        name=payload.name,
        ward_number=payload.ward_number,
        population=payload.population,
        criticality_score=payload.criticality_score,
    )
    if payload.centroid_lat is not None and payload.centroid_lng is not None:
        ward.centroid = make_point(payload.centroid_lat, payload.centroid_lng)
    db.add(ward)
    db.commit()
    db.refresh(ward)
    return _ward_to_out(ward)
