"""Smart Priority Engine.

Priority = 30% Risk + 20% Severity + 15% Demand + 15% Location Criticality
           + 10% Spatial Impact + 10% Time Pending

All inputs are expected to already be normalized to a 0-100 scale.
"""
from datetime import datetime

WEIGHTS = {
    "risk": 0.30,
    "severity": 0.20,
    "demand": 0.15,
    "location_criticality": 0.15,
    "spatial_impact": 0.10,
    "time_pending": 0.10,
}


def time_pending_score(created_at: datetime, max_days: int = 30) -> float:
    """0-100, grows the longer a complaint has been open (caps at max_days)."""
    age_days = (datetime.utcnow() - created_at).days
    return round(min(age_days, max_days) / max_days * 100, 2)


def demand_score(nearby_count: int, saturation: int = 15) -> float:
    """0-100 score from count of similar/nearby complaints (density of demand)."""
    return round(min(nearby_count, saturation) / saturation * 100, 2)


def compute_priority(
    risk: float,
    severity: float,
    demand: float,
    location_criticality: float,
    spatial_impact: float,
    time_pending: float,
) -> dict:
    score = (
        WEIGHTS["risk"] * risk
        + WEIGHTS["severity"] * severity
        + WEIGHTS["demand"] * demand
        + WEIGHTS["location_criticality"] * location_criticality
        + WEIGHTS["spatial_impact"] * spatial_impact
        + WEIGHTS["time_pending"] * time_pending
    )
    score = round(max(0.0, min(100.0, score)), 2)
    level = priority_level(score)
    return {"priority_score": score, "priority_level": level}


def priority_level(score: float) -> str:
    if score >= 80:
        return "Critical"
    if score >= 60:
        return "High"
    if score >= 40:
        return "Medium"
    return "Low"


def contribution_breakdown(
    risk: float,
    severity: float,
    demand: float,
    location_criticality: float,
    spatial_impact: float,
    time_pending: float,
) -> dict:
    """Returns each factor's weighted contribution to the final score, used
    directly by the explainability module."""
    return {
        "risk": round(WEIGHTS["risk"] * risk, 2),
        "severity": round(WEIGHTS["severity"] * severity, 2),
        "demand": round(WEIGHTS["demand"] * demand, 2),
        "location_criticality": round(WEIGHTS["location_criticality"] * location_criticality, 2),
        "spatial_impact": round(WEIGHTS["spatial_impact"] * spatial_impact, 2),
        "time_pending": round(WEIGHTS["time_pending"] * time_pending, 2),
    }
