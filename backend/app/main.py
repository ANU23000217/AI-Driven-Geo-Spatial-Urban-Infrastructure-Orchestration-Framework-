import os
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app.config import settings
from app.database import Base, engine
from app import models  # noqa: F401  (ensures models are registered on Base)

from app.routers import (
    auth, complaints, classification, hotspots, risk, priority,
    recommendations, wards, infrastructure, spatial, feedback, analytics, training,
    uploads,
)

app = FastAPI(
    title="AI-Driven Geo-Spatial Urban Infrastructure Orchestration Framework",
    description=(
        "Final-year project backend: citizen complaint intake, AI classification "
        "(TF-IDF + Logistic Regression / Linear SVM), DBSCAN hotspot detection, "
        "risk prediction (Logistic Regression / Random Forest / Gradient Boosting), "
        "a weighted smart priority engine, rule-based explainable recommendations, "
        "and a full PostGIS-backed municipal GIS dashboard API."
    ),
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.FRONTEND_ORIGIN, "http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
def on_startup():
    # Creates any tables not already created by database/schema.sql.
    # Running schema.sql manually first is still recommended for PostGIS
    # extension setup + spatial indexes, but this keeps the app resilient.
    Base.metadata.create_all(bind=engine)
    os.makedirs(settings.UPLOAD_DIR, exist_ok=True)


# Serves uploaded complaint photos/PDFs back out as static files, e.g.
# a file saved to ./uploads/<uuid>.jpg becomes reachable at
# http://localhost:8000/uploads/<uuid>.jpg
app.mount("/uploads", StaticFiles(directory=settings.UPLOAD_DIR), name="uploads")


@app.get("/")
def root():
    return {
        "project": "AI-Driven Geo-Spatial Urban Infrastructure Orchestration Framework",
        "status": "running",
        "docs": "/docs",
    }


@app.get("/api/health")
def health():
    return {"status": "ok"}


app.include_router(auth.router)
app.include_router(complaints.router)
app.include_router(classification.router)
app.include_router(hotspots.router)
app.include_router(risk.router)
app.include_router(priority.router)
app.include_router(recommendations.router)
app.include_router(wards.router)
app.include_router(infrastructure.router)
app.include_router(spatial.router)
app.include_router(feedback.router)
app.include_router(analytics.router)
app.include_router(training.router)
app.include_router(uploads.router)
