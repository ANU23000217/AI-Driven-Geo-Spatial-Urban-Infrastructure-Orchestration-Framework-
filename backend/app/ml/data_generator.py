"""Generates a realistic synthetic municipal complaints dataset.

No external dataset or paid API is required - everything is generated
locally using templated text + randomized geo-coordinates around a
fictional city center, with correlated severity/risk/resolution fields
so the downstream ML models have real signal to learn from.
"""
import random
from datetime import datetime, timedelta
import numpy as np
import pandas as pd

random.seed(42)
np.random.seed(42)

CITY_CENTER = (13.0827, 80.2707)  # lat, lng (fictional demo city)

CATEGORIES = {
    "pothole": {
        "templates": [
            "Large pothole on {road} causing traffic issues near {landmark}",
            "Deep pothole forming after rains on {road}, vehicles getting damaged",
            "Road surface broken with multiple potholes near {landmark}",
        ],
        "severity_range": (30, 85),
        "department": "Roads & Transport",
    },
    "streetlight": {
        "templates": [
            "Streetlight not working on {road} for the past week, area is dark at night",
            "Broken streetlight pole near {landmark}, safety concern for pedestrians",
            "Flickering street lamp on {road} needs replacement",
        ],
        "severity_range": (10, 55),
        "department": "Electrical Department",
    },
    "garbage": {
        "templates": [
            "Garbage not collected for days near {landmark}, foul smell in the area",
            "Overflowing garbage bin on {road} attracting stray animals",
            "Illegal dumping of waste near {landmark}",
        ],
        "severity_range": (20, 70),
        "department": "Sanitation Department",
    },
    "water_leakage": {
        "templates": [
            "Water pipeline leakage on {road} wasting large amount of water",
            "Continuous water logging near {landmark} due to pipe burst",
            "Drinking water contamination reported near {landmark}",
        ],
        "severity_range": (40, 95),
        "department": "Water Supply Department",
    },
    "drainage": {
        "templates": [
            "Blocked drainage causing sewage overflow near {landmark}",
            "Open drain on {road} is a hazard for children",
            "Stagnant water in drain near {landmark}, mosquito breeding risk",
        ],
        "severity_range": (35, 90),
        "department": "Sewage & Drainage Department",
    },
    "electricity": {
        "templates": [
            "Frequent power outage in {landmark} area for the last 3 days",
            "Exposed electrical wiring near {road}, extremely dangerous",
            "Transformer near {landmark} making loud noise and sparking",
        ],
        "severity_range": (45, 98),
        "department": "Electrical Department",
    },
    "park_maintenance": {
        "templates": [
            "Park near {landmark} has broken benches and overgrown grass",
            "Playground equipment damaged in {landmark} park, unsafe for kids",
            "Public park on {road} needs cleaning and maintenance",
        ],
        "severity_range": (5, 40),
        "department": "Parks & Horticulture",
    },
    "traffic_signal": {
        "templates": [
            "Traffic signal malfunctioning at {road} junction causing congestion",
            "Traffic light near {landmark} stuck on red for hours",
            "Missing traffic sign near {road} leading to accidents",
        ],
        "severity_range": (30, 80),
        "department": "Traffic Management",
    },
}

ROADS = [
    "Anna Salai", "Mount Road", "GST Road", "OMR", "ECR", "Poonamallee High Road",
    "Velachery Main Road", "Nungambakkam High Road", "Adyar Bridge Road",
    "Kilpauk Garden Road", "T Nagar Main Road", "Guindy Industrial Estate Road",
]
LANDMARKS = [
    "Central Bus Stand", "Municipal School", "City Hospital", "Ward Office",
    "Community Hall", "Railway Station", "Government College", "Fire Station",
    "Public Market", "Sports Complex", "Water Tank", "Bus Terminus",
]

WARDS = [
    {"ward_number": i, "name": f"Ward {i}", "population": random.randint(8000, 45000),
     "criticality_score": round(random.uniform(30, 90), 1),
     "lat": CITY_CENTER[0] + random.uniform(-0.05, 0.05),
     "lng": CITY_CENTER[1] + random.uniform(-0.05, 0.05)}
    for i in range(1, 13)
]


def _random_point_near(lat, lng, spread=0.01):
    return lat + random.uniform(-spread, spread), lng + random.uniform(-spread, spread)


def generate_complaints(n=220) -> pd.DataFrame:
    rows = []
    now = datetime.utcnow()
    for i in range(n):
        cat_name = random.choice(list(CATEGORIES.keys()))
        cat = CATEGORIES[cat_name]
        template = random.choice(cat["templates"])
        road = random.choice(ROADS)
        landmark = random.choice(LANDMARKS)
        text = template.format(road=road, landmark=landmark)

        ward = random.choice(WARDS)
        lat, lng = _random_point_near(ward["lat"], ward["lng"])

        severity = np.clip(np.random.normal(
            (cat["severity_range"][0] + cat["severity_range"][1]) / 2,
            10,
        ), 0, 100)

        age_days = random.randint(0, 60)
        created_at = now - timedelta(days=age_days)

        # risk correlates with severity, ward criticality and age (older unresolved = riskier)
        risk = np.clip(
            0.5 * severity
            + 0.3 * ward["criticality_score"]
            + 0.2 * min(age_days, 30) / 30 * 100
            + np.random.normal(0, 8),
            0,
            100,
        )

        resolved = random.random() < 0.55
        rows.append({
            "id": i + 1,
            "description": text,
            "category": cat_name,
            "department": cat["department"],
            "severity": round(float(severity), 2),
            "risk_score": round(float(risk), 2),
            "ward_number": ward["ward_number"],
            "ward_criticality": ward["criticality_score"],
            "lat": lat,
            "lng": lng,
            "age_days": age_days,
            "created_at": created_at,
            "status": "resolved" if resolved else random.choice(
                ["submitted", "classified", "assigned", "in_progress"]
            ),
        })
    return pd.DataFrame(rows)


def generate_infrastructure(n=60) -> pd.DataFrame:
    categories = ["road", "water", "electricity", "sewage", "streetlight", "park", "drainage"]
    conditions = ["good", "fair", "poor", "critical"]
    rows = []
    for i in range(n):
        ward = random.choice(WARDS)
        lat, lng = _random_point_near(ward["lat"], ward["lng"])
        rows.append({
            "id": i + 1,
            "name": f"{random.choice(categories).title()} Asset #{i + 1}",
            "category": random.choice(categories),
            "condition": random.choices(conditions, weights=[0.4, 0.3, 0.2, 0.1])[0],
            "age_years": random.randint(0, 40),
            "ward_number": ward["ward_number"],
            "lat": lat,
            "lng": lng,
        })
    return pd.DataFrame(rows)


def generate_wards() -> pd.DataFrame:
    return pd.DataFrame(WARDS)


if __name__ == "__main__":
    df = generate_complaints()
    print(df.head())
    print(df.shape)
