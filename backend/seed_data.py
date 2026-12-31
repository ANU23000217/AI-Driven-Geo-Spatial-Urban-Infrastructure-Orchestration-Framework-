"""Seeds the database with:
  - 12 demo wards (with centroid geometry)
  - ~60 infrastructure records
  - 3 demo users (citizen / authority / admin)
  - ~220 synthetic complaints already run through the full AI/GIS pipeline

Run AFTER creating the schema (database/schema.sql) and setting DATABASE_URL,
and AFTER training the models once (python train_models.py), OR simply run
this script - it will fall back to un-trained heuristics for anything not
yet trained and you can call POST /api/training/run afterwards then
POST /api/priority/recompute-all to refresh everything with trained models.

Usage:
    cd backend
    python seed_data.py
"""
import sys
import os
sys.path.insert(0, os.path.dirname(__file__))

from datetime import datetime, timedelta
from app.database import SessionLocal, engine, Base
from app import models
from app.utils.security import hash_password
from app.utils.geo import make_point
from app.ml import data_generator


def seed():
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()

    try:
        # ---------------- Wards ----------------
        wards_df = data_generator.generate_wards()
        ward_objs = {}
        for _, row in wards_df.iterrows():
            existing = db.query(models.Ward).filter(models.Ward.ward_number == row["ward_number"]).first()
            if existing:
                ward_objs[row["ward_number"]] = existing
                continue
            ward = models.Ward(
                name=row["name"],
                ward_number=int(row["ward_number"]),
                population=int(row["population"]),
                criticality_score=float(row["criticality_score"]),
                centroid=make_point(row["lat"], row["lng"]),
            )
            db.add(ward)
            db.commit()
            db.refresh(ward)
            ward_objs[row["ward_number"]] = ward
        print(f"Seeded {len(ward_objs)} wards")

        # ---------------- Demo Users ----------------
        demo_users = [
            {"full_name": "Citizen Demo", "email": "citizen@demo.com", "password": "citizen123", "role": "citizen"},
            {"full_name": "Authority Demo", "email": "authority@demo.com", "password": "authority123", "role": "authority"},
            {"full_name": "Admin Demo", "email": "admin@demo.com", "password": "admin123", "role": "admin"},
        ]
        citizen_user = None
        for u in demo_users:
            existing = db.query(models.User).filter(models.User.email == u["email"]).first()
            if existing:
                if u["role"] == "citizen":
                    citizen_user = existing
                continue
            user = models.User(
                full_name=u["full_name"], email=u["email"],
                hashed_password=hash_password(u["password"]), role=u["role"],
                ward_id=ward_objs[1].id,
            )
            db.add(user)
            db.commit()
            db.refresh(user)
            if u["role"] == "citizen":
                citizen_user = user
        print("Seeded demo users: citizen@demo.com / authority@demo.com / admin@demo.com (see README for passwords)")

        # ---------------- Infrastructure ----------------
        if db.query(models.Infrastructure).count() == 0:
            infra_df = data_generator.generate_infrastructure(60)
            for _, row in infra_df.iterrows():
                item = models.Infrastructure(
                    name=row["name"], category=row["category"], condition=row["condition"],
                    age_years=int(row["age_years"]), ward_id=ward_objs[int(row["ward_number"])].id,
                    location=make_point(row["lat"], row["lng"]),
                )
                db.add(item)
            db.commit()
            print(f"Seeded {len(infra_df)} infrastructure records")

        # ---------------- Complaints (raw, pipeline run separately) ----------------
        if db.query(models.Complaint).count() == 0:
            complaints_df = data_generator.generate_complaints(220)
            for _, row in complaints_df.iterrows():
                complaint = models.Complaint(
                    citizen_id=citizen_user.id,
                    ward_id=ward_objs[int(row["ward_number"])].id,
                    description=row["description"],
                    location=make_point(row["lat"], row["lng"]),
                    category=row["category"],
                    severity=row["severity"],
                    risk_score=row["risk_score"],
                    location_criticality=row["ward_criticality"],
                    status=row["status"],
                    created_at=row["created_at"],
                )
                if row["status"] == "resolved":
                    complaint.resolved_at = row["created_at"] + timedelta(days=3)
                db.add(complaint)
            db.commit()
            print(f"Seeded {len(complaints_df)} complaints")

        print("\nSeeding complete.")
        print("Next steps:")
        print("  1. python train_models.py          # trains + persists ML models")
        print("  2. POST /api/priority/recompute-all # (as admin) runs full AI/GIS pipeline on seeded complaints")
        print("  3. POST /api/hotspots/detect        # (as admin) runs DBSCAN over seeded complaints")

    finally:
        db.close()


if __name__ == "__main__":
    seed()
