from typing import Optional, List, Dict, Any
from datetime import datetime
from pydantic import BaseModel, EmailStr, Field


# ---------------- AUTH ----------------
class UserCreate(BaseModel):
    full_name: str
    email: EmailStr
    password: str
    role: str = "citizen"
    phone: Optional[str] = None
    ward_id: Optional[int] = None


class UserLogin(BaseModel):
    email: EmailStr
    password: str


class UserOut(BaseModel):
    id: int
    full_name: str
    email: EmailStr
    role: str
    phone: Optional[str] = None
    ward_id: Optional[int] = None
    is_active: bool

    class Config:
        from_attributes = True


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


# ---------------- WARDS ----------------
class WardCreate(BaseModel):
    name: str
    ward_number: int
    population: int = 0
    criticality_score: float = 50.0
    boundary_geojson: Optional[Dict[str, Any]] = None
    centroid_lat: Optional[float] = None
    centroid_lng: Optional[float] = None


class WardOut(BaseModel):
    id: int
    name: str
    ward_number: int
    population: int
    criticality_score: float

    class Config:
        from_attributes = True


# ---------------- INFRASTRUCTURE ----------------
class InfrastructureCreate(BaseModel):
    name: str
    category: str
    condition: str = "good"
    age_years: int = 0
    ward_id: Optional[int] = None
    lat: float
    lng: float


class InfrastructureOut(BaseModel):
    id: int
    name: str
    category: str
    condition: str
    age_years: int
    ward_id: Optional[int]
    lat: float
    lng: float

    class Config:
        from_attributes = True


# ---------------- COMPLAINTS ----------------
class ComplaintCreate(BaseModel):
    description: str
    image_url: Optional[str] = None
    lat: float
    lng: float
    ward_id: Optional[int] = None


class ComplaintOut(BaseModel):
    id: int
    citizen_id: Optional[int]
    ward_id: Optional[int]
    description: str
    image_url: Optional[str]
    lat: float
    lng: float
    category: Optional[str]
    classification_model: Optional[str]
    classification_confidence: Optional[float]
    severity: float
    risk_score: float
    demand_score: float
    location_criticality: float
    spatial_impact_score: float
    time_pending_score: float
    priority_score: float
    priority_level: str
    department: Optional[str]
    status: str
    hotspot_id: Optional[int]
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


class ComplaintStatusUpdate(BaseModel):
    status: str


# ---------------- HOTSPOTS ----------------
class HotspotOut(BaseModel):
    id: int
    cluster_label: int
    category: Optional[str]
    complaint_count: int
    centroid_lat: Optional[float]
    centroid_lng: Optional[float]
    boundary_geojson: Optional[Dict[str, Any]]
    risk_level: str
    avg_priority: float
    generated_at: datetime

    class Config:
        from_attributes = True


# ---------------- RECOMMENDATIONS ----------------
class RecommendationOut(BaseModel):
    id: int
    complaint_id: int
    recommended_department: Optional[str]
    recommended_action: Optional[str]
    explanation: Optional[Dict[str, Any]]
    confidence: Optional[float]
    created_at: datetime

    class Config:
        from_attributes = True


# ---------------- FEEDBACK ----------------
class FeedbackCreate(BaseModel):
    complaint_id: int
    rating: int = Field(ge=1, le=5)
    satisfied: bool
    comments: Optional[str] = None


class FeedbackOut(BaseModel):
    id: int
    complaint_id: int
    citizen_id: Optional[int]
    rating: int
    satisfied: bool
    comments: Optional[str]
    reopened: bool
    created_at: datetime

    class Config:
        from_attributes = True


# ---------------- ANALYTICS ----------------
class ModelMetrics(BaseModel):
    model_name: str
    accuracy: float
    precision: float
    recall: float
    f1_score: float
    confusion_matrix: List[List[int]]
    cv_mean_accuracy: Optional[float] = None
    is_best: bool = False


class TrainingReport(BaseModel):
    classification_models: List[ModelMetrics]
    risk_models: List[ModelMetrics]
    best_classification_model: str
    best_risk_model: str
    trained_at: datetime
