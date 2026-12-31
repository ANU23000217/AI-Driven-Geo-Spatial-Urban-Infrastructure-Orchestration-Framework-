"""Explainable Recommendation Engine.

Produces a human-readable explanation of *why* a complaint received its
priority score/level and *what* department/action is recommended, based on
the weighted feature contributions from the priority engine (a transparent,
rule-based alternative to a black-box SHAP/LIME explainer - fully local,
no extra heavy dependency required).
"""
from app.ml import priority_engine

DEPARTMENT_BY_CATEGORY = {
    "pothole": "Roads & Transport",
    "streetlight": "Electrical Department",
    "garbage": "Sanitation Department",
    "water_leakage": "Water Supply Department",
    "drainage": "Sewage & Drainage Department",
    "electricity": "Electrical Department",
    "park_maintenance": "Parks & Horticulture",
    "traffic_signal": "Traffic Management",
}

ACTION_BY_LEVEL = {
    "Critical": "Dispatch emergency response team within 24 hours and notify ward authority immediately.",
    "High": "Schedule resolution within 3-5 working days and assign a field inspector.",
    "Medium": "Add to the weekly maintenance queue for the responsible department.",
    "Low": "Log for routine maintenance cycle; monitor for escalation.",
}


def generate_explanation(
    category: str,
    risk: float,
    severity: float,
    demand: float,
    location_criticality: float,
    spatial_impact: float,
    time_pending: float,
) -> dict:
    contributions = priority_engine.contribution_breakdown(
        risk, severity, demand, location_criticality, spatial_impact, time_pending
    )
    result = priority_engine.compute_priority(
        risk, severity, demand, location_criticality, spatial_impact, time_pending
    )

    # Rank factors by contribution to build a natural-language explanation
    ranked = sorted(contributions.items(), key=lambda kv: kv[1], reverse=True)
    top_factors = ranked[:3]

    factor_labels = {
        "risk": "predicted risk level",
        "severity": "reported severity",
        "demand": "number of similar nearby complaints",
        "location_criticality": "criticality of the ward/location",
        "spatial_impact": "proximity to an existing hotspot",
        "time_pending": "time the complaint has remained unresolved",
    }

    reasons = [
        f"{factor_labels[name]} contributed {value} points"
        for name, value in top_factors
    ]
    explanation_text = (
        f"This complaint was scored {result['priority_score']}/100 "
        f"({result['priority_level']} priority). The main drivers were: "
        + "; ".join(reasons) + "."
    )

    department = DEPARTMENT_BY_CATEGORY.get(category, "General Municipal Services")
    action = ACTION_BY_LEVEL[result["priority_level"]]

    return {
        "priority_score": result["priority_score"],
        "priority_level": result["priority_level"],
        "feature_contributions": contributions,
        "explanation_text": explanation_text,
        "recommended_department": department,
        "recommended_action": action,
        "confidence": round(min(0.99, 0.6 + result["priority_score"] / 250), 2),
    }
