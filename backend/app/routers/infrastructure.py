from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app import models, schemas
from app.database import get_db
from app.utils.geo import make_point, geom_to_latlng
from app.utils.security import require_roles

router = APIRouter(prefix="/api/infrastructure", tags=["Infrastructure"])


def _to_out(item: models.Infrastructure) -> schemas.InfrastructureOut:
    lat, lng = geom_to_latlng(item.location)
    return schemas.InfrastructureOut(
        id=item.id, name=item.name, category=item.category, condition=item.condition,
        age_years=item.age_years, ward_id=item.ward_id, lat=lat, lng=lng,
    )


@router.get("", response_model=List[schemas.InfrastructureOut])
def list_infrastructure(
    category: Optional[str] = None,
    ward_id: Optional[int] = None,
    db: Session = Depends(get_db),
):
    q = db.query(models.Infrastructure)
    if category:
        q = q.filter(models.Infrastructure.category == category)
    if ward_id:
        q = q.filter(models.Infrastructure.ward_id == ward_id)
    return [_to_out(i) for i in q.all()]


@router.post("", response_model=schemas.InfrastructureOut, status_code=201)
def create_infrastructure(
    payload: schemas.InfrastructureCreate,
    db: Session = Depends(get_db),
    _staff: models.User = Depends(require_roles("admin", "authority")),
):
    item = models.Infrastructure(
        name=payload.name,
        category=payload.category,
        condition=payload.condition,
        age_years=payload.age_years,
        ward_id=payload.ward_id,
        location=make_point(payload.lat, payload.lng),
    )
    db.add(item)
    db.commit()
    db.refresh(item)
    return _to_out(item)


@router.delete("/{infra_id}", status_code=204)
def delete_infrastructure(
    infra_id: int,
    db: Session = Depends(get_db),
    _staff: models.User = Depends(require_roles("admin")),
):
    item = db.query(models.Infrastructure).filter(models.Infrastructure.id == infra_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Not found")
    db.delete(item)
    db.commit()
    return None
