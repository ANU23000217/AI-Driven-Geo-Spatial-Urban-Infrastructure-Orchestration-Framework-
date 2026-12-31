from sqlalchemy import (
    Column, Integer, String, Float, Boolean, ForeignKey, DateTime, Text, CheckConstraint
)
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from geoalchemy2 import Geometry
from sqlalchemy.dialects.postgresql import JSONB

from app.database import Base


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    full_name = Column(String(150), nullable=False)
    email = Column(String(150), unique=True, nullable=False, index=True)
    hashed_password = Column(String(255), nullable=False)
    role = Column(String(20), nullable=False, default="citizen")
    phone = Column(String(20))
    ward_id = Column(Integer, ForeignKey("wards.id"))
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime(timezone=False), server_default=func.now())

    ward = relationship("Ward", back_populates="residents")
    complaints = relationship("Complaint", back_populates="citizen")

    __table_args__ = (
        CheckConstraint("role in ('citizen','authority','admin')", name="ck_user_role"),
    )


class Ward(Base):
    __tablename__ = "wards"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(150), nullable=False)
    ward_number = Column(Integer, unique=True, nullable=False)
    population = Column(Integer, default=0)
    criticality_score = Column(Float, default=50.0)
    boundary = Column(Geometry(geometry_type="POLYGON", srid=4326))
    centroid = Column(Geometry(geometry_type="POINT", srid=4326))
    created_at = Column(DateTime(timezone=False), server_default=func.now())

    residents = relationship("User", back_populates="ward")
    infrastructure = relationship("Infrastructure", back_populates="ward")
    complaints = relationship("Complaint", back_populates="ward")


class Infrastructure(Base):
    __tablename__ = "infrastructure"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(200), nullable=False)
    category = Column(String(50), nullable=False)
    condition = Column(String(20), default="good")
    age_years = Column(Integer, default=0)
    ward_id = Column(Integer, ForeignKey("wards.id"))
    location = Column(Geometry(geometry_type="POINT", srid=4326), nullable=False)
    last_inspected = Column(DateTime(timezone=False))
    created_at = Column(DateTime(timezone=False), server_default=func.now())

    ward = relationship("Ward", back_populates="infrastructure")


class Complaint(Base):
    __tablename__ = "complaints"

    id = Column(Integer, primary_key=True, index=True)
    citizen_id = Column(Integer, ForeignKey("users.id"))
    ward_id = Column(Integer, ForeignKey("wards.id"))
    description = Column(Text, nullable=False)
    image_url = Column(String(500))
    location = Column(Geometry(geometry_type="POINT", srid=4326), nullable=False)

    category = Column(String(50))
    classification_model = Column(String(50))
    classification_confidence = Column(Float)

    severity = Column(Float, default=0)
    risk_score = Column(Float, default=0)
    demand_score = Column(Float, default=0)
    location_criticality = Column(Float, default=0)
    spatial_impact_score = Column(Float, default=0)
    time_pending_score = Column(Float, default=0)

    priority_score = Column(Float, default=0)
    priority_level = Column(String(20), default="Low")

    department = Column(String(100))
    status = Column(String(30), default="submitted")

    hotspot_id = Column(Integer, ForeignKey("hotspots.id"))

    created_at = Column(DateTime(timezone=False), server_default=func.now())
    updated_at = Column(DateTime(timezone=False), server_default=func.now(), onupdate=func.now())
    resolved_at = Column(DateTime(timezone=False))

    citizen = relationship("User", back_populates="complaints")
    ward = relationship("Ward", back_populates="complaints")
    hotspot = relationship("Hotspot", back_populates="complaints")
    recommendations = relationship("Recommendation", back_populates="complaint")
    feedback_items = relationship("Feedback", back_populates="complaint")


class Hotspot(Base):
    __tablename__ = "hotspots"

    id = Column(Integer, primary_key=True, index=True)
    cluster_label = Column(Integer, nullable=False)
    category = Column(String(50))
    complaint_count = Column(Integer, default=0)
    centroid = Column(Geometry(geometry_type="POINT", srid=4326))
    boundary = Column(Geometry(geometry_type="POLYGON", srid=4326))
    risk_level = Column(String(20), default="Medium")
    avg_priority = Column(Float, default=0)
    generated_at = Column(DateTime(timezone=False), server_default=func.now())

    complaints = relationship("Complaint", back_populates="hotspot")


class Recommendation(Base):
    __tablename__ = "recommendations"

    id = Column(Integer, primary_key=True, index=True)
    complaint_id = Column(Integer, ForeignKey("complaints.id", ondelete="CASCADE"))
    recommended_department = Column(String(100))
    recommended_action = Column(Text)
    explanation = Column(JSONB)
    confidence = Column(Float)
    created_at = Column(DateTime(timezone=False), server_default=func.now())

    complaint = relationship("Complaint", back_populates="recommendations")


class Feedback(Base):
    __tablename__ = "feedback"

    id = Column(Integer, primary_key=True, index=True)
    complaint_id = Column(Integer, ForeignKey("complaints.id", ondelete="CASCADE"))
    citizen_id = Column(Integer, ForeignKey("users.id"))
    rating = Column(Integer)
    satisfied = Column(Boolean)
    comments = Column(Text)
    reopened = Column(Boolean, default=False)
    created_at = Column(DateTime(timezone=False), server_default=func.now())

    complaint = relationship("Complaint", back_populates="feedback_items")
