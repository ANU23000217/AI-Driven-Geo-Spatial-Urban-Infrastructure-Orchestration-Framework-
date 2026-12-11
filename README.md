# AI-Driven Geo-Spatial Urban Infrastructure Orchestration Framework

A complete, locally-runnable final-year project: citizens report municipal
infrastructure issues (potholes, water leaks, streetlight failures, etc.).
The system automatically classifies the complaint using NLP, predicts its
risk with ML, detects geographic hotspots with DBSCAN, computes a weighted
smart-priority score, generates an explainable recommendation, routes it to
the right department, and lets citizens give feedback that can automatically
re-open and re-prioritize a complaint.

---

## 1. Tech Stack

| Layer      | Technology |
|------------|------------|
| Frontend   | React + Vite + React-Leaflet + Leaflet + Axios + Recharts |
| Backend    | Python FastAPI + SQLAlchemy + Pydantic |
| Database   | PostgreSQL + PostGIS |
| AI / GIS   | Pandas, NumPy, Scikit-learn, GeoPandas, Shapely |

No Java, Spring Boot, Docker, TensorFlow, PyTorch, or LSTM is used anywhere.

---

## 2. Folder Structure

```
urban-orchestration/
├── backend/
│   ├── app/
│   │   ├── main.py                 # FastAPI app + router wiring
│   │   ├── config.py                # Settings (.env driven)
│   │   ├── database.py              # SQLAlchemy engine/session
│   │   ├── models.py                # ORM models (PostGIS geometry columns)
│   │   ├── schemas.py               # Pydantic request/response models
│   │   ├── routers/
│   │   │   ├── auth.py
│   │   │   ├── complaints.py        # Core AI/GIS pipeline orchestration
│   │   │   ├── classification.py
│   │   │   ├── risk.py
│   │   │   ├── hotspots.py
│   │   │   ├── priority.py
│   │   │   ├── recommendations.py
│   │   │   ├── wards.py
│   │   │   ├── infrastructure.py
│   │   │   ├── spatial.py
│   │   │   ├── feedback.py
│   │   │   ├── analytics.py
│   │   │   └── training.py
│   │   ├── ml/
│   │   │   ├── data_generator.py    # Synthetic municipal dataset (220+ records)
│   │   │   ├── text_classification.py  # TF-IDF + LogReg vs Linear SVM
│   │   │   ├── risk_model.py        # LogReg vs Random Forest vs Gradient Boosting
│   │   │   ├── hotspot_detection.py # DBSCAN + convex-hull boundaries
│   │   │   ├── trend_analysis.py    # Temporal trend analysis
│   │   │   ├── priority_engine.py   # Weighted smart priority formula
│   │   │   └── explainability.py    # Rule-based explainable recommendations
│   │   └── utils/
│   │       ├── security.py          # JWT auth, password hashing, RBAC
│   │       └── geo.py               # PostGIS <-> lat/lng helpers, haversine
│   ├── models_store/                 # Trained model artifacts (.joblib) — created at runtime
│   ├── requirements.txt
│   ├── .env.example
│   ├── seed_data.py                  # Seeds wards, users, infra, complaints
│   └── train_models.py               # CLI to train + persist ML models
├── database/
│   └── schema.sql                    # Full PostGIS schema (tables, indexes, triggers)
├── frontend/
│   ├── package.json
│   ├── vite.config.js
│   ├── index.html
│   ├── .env.example
│   └── src/
│       ├── main.jsx, App.jsx
│       ├── api/api.js                # Axios client for all 31 backend endpoints
│       ├── context/AuthContext.jsx
│       ├── components/               # Navbar, MapView, LocationPicker, ProtectedRoute, StatCard
│       └── pages/                    # Login, Register, Citizen/Authority/Admin dashboards,
│                                      # SubmitComplaint, MyComplaints, ComplaintDetails,
│                                      # GISDashboard, PriorityManagement, HotspotRiskAnalysis,
│                                      # Analytics, InfrastructureManagement, ModelPerformance
└── README.md
```

---

## 3. Prerequisites

- Python 3.10+
- Node.js 18+
- PostgreSQL 14+ with the PostGIS extension available (`postgresql-14-postgis-3` or similar package)

### Install PostgreSQL + PostGIS (Ubuntu example)

```bash
sudo apt-get update
sudo apt-get install -y postgresql postgresql-contrib postgis postgresql-14-postgis-3
```

(On macOS: `brew install postgresql postgis`. On Windows: use the PostgreSQL installer's Stack Builder to add PostGIS.)

---

## 4. Database Setup

```bash
# 1. Create the database and user
sudo -u postgres psql <<SQL
CREATE USER urban_user WITH PASSWORD 'urban_pass';
CREATE DATABASE urban_orchestration OWNER urban_user;
GRANT ALL PRIVILEGES ON DATABASE urban_orchestration TO urban_user;
SQL

# 2. Load the schema (creates the PostGIS extension, tables, spatial indexes, triggers)
psql -U urban_user -d urban_orchestration -h localhost -f database/schema.sql
```

---

## 5. Backend Setup & Run

```bash
cd backend
python -m venv venv
source venv/bin/activate          # Windows: venv\Scripts\activate

pip install -r requirements.txt

cp .env.example .env              # edit DATABASE_URL / SECRET_KEY if needed

# Seed wards, demo users, infrastructure, and 220 synthetic complaints
python seed_data.py

# Train the ML models (TF-IDF classifiers + risk models) and persist them
python train_models.py

# Start the API server
uvicorn app.main:app --reload --port 8000
```

The API is now live at `http://localhost:8000` — interactive docs at
`http://localhost:8000/docs`.

### Run the AI/GIS pipeline on the seeded data (one-time, as admin)

After the server is running, log in as `admin@demo.com` / `admin123` via
`/api/auth/login` to get a token, then call (with `Authorization: Bearer <token>`):

```bash
curl -X POST http://localhost:8000/api/priority/recompute-all -H "Authorization: Bearer <TOKEN>"
curl -X POST "http://localhost:8000/api/hotspots/detect?eps_km=0.35&min_samples=4" -H "Authorization: Bearer <TOKEN>"
```

Or simply do this from the **Admin Dashboard** in the frontend — it has one-click
buttons for "Train ML Models", "Recompute All Priorities", and "Run DBSCAN
Hotspot Detection".

---

## 6. Frontend Setup & Run

```bash
cd frontend
npm install
cp .env.example .env              # points VITE_API_BASE_URL at http://localhost:8000
npm run dev
```

Open `http://localhost:5173`.

---

## 7. Demo Accounts

| Role      | Email               | Password     |
|-----------|---------------------|--------------|
| Citizen   | citizen@demo.com    | citizen123   |
| Authority | authority@demo.com  | authority123 |
| Admin     | admin@demo.com      | admin123     |

(You can also register new accounts of any role from the Register page.)

---

## 8. End-to-End Demo Walkthrough

1. **Seed + train** (backend section above) so there's realistic data.
2. Log in as **admin@demo.com** → Admin Dashboard → click **Train ML Models**,
   then **Recompute All Priorities**, then **Run DBSCAN Hotspot Detection**.
   Check **Model Performance** to see accuracy/precision/recall/F1/confusion
   matrices for all 5 models (TF-IDF+LogReg, Linear SVM, LogReg, Random
   Forest, Gradient Boosting) with the best of each auto-highlighted.
3. Visit the **GIS Dashboard** to see complaint markers (colored by priority),
   DBSCAN hotspot polygons (colored by risk), and infrastructure markers on
   an interactive Leaflet map with toggleable layers.
4. Log out, log in as **citizen@demo.com** → **Submit Complaint** → describe
   an issue (e.g. "Large pothole near the bus stand causing traffic"), click
   a location on the map, submit. You'll immediately see:
   - AI-predicted category + confidence (TF-IDF + best-of-LogReg/SVM)
   - Rule-based severity estimate
   - ML-predicted risk score (best-of-LogReg/RandomForest/GradientBoosting)
   - Final weighted priority score/level
   - Assigned department
5. Open the complaint's **details page** to see the full explainable
   breakdown: each of the six weighted factors (Risk 30%, Severity 20%,
   Demand 15%, Location Criticality 15%, Spatial Impact 10%, Time Pending
   10%) with its contribution bar, plus the natural-language explanation and
   recommended action.
6. Log in as **authority@demo.com** → **Priority Management** to see the
   full sortable/filterable priority queue; mark a complaint **Resolved**.
7. Log back in as the citizen who filed that complaint → open it → submit
   **feedback** with "Are you satisfied? → No". The complaint automatically
   reopens and its priority is recomputed — automatic re-prioritization.
8. Visit **Analytics** (authority/admin) for KPI cards, category/status
   charts, daily complaint volume trend, category trend direction
   (increasing/decreasing/stable), and ward-wise resolution-rate table.
9. Visit **Hotspot / Risk Analysis** to re-run DBSCAN with different
   `eps_km` / `min_samples` and see the map + tables update live.

---

## 9. Testing Instructions

### Backend

```bash
cd backend
source venv/bin/activate

# Sanity-check every file compiles
python -m py_compile $(find . -name "*.py")

# Verify the FastAPI app boots and every route is registered
python -c "from app.main import app; print(len(app.openapi()['paths']), 'endpoints registered')"

# Run the ML pipeline standalone (no DB needed) to see live metrics
python train_models.py
```

### Frontend

```bash
cd frontend
npm run build      # production build — fails loudly on any JSX/import error
npm run dev         # local dev server with hot reload
```

### Manual API testing

Use the interactive Swagger UI at `http://localhost:8000/docs` to exercise
every endpoint (register/login, submit complaint, train models, detect
hotspots, etc.) without touching the frontend at all.

---

## 10. How the Algorithms Are Wired End-to-End

1. Citizen submits a complaint (`POST /api/complaints`) with text + GPS point.
2. **TF-IDF + best-of-{Logistic Regression, Linear SVM}** classifies the
   complaint into one of 8 categories with a confidence score.
3. A rule-based keyword-intensity function estimates **severity** (0–100).
4. **Location criticality** is pulled from the complaint's ward.
5. **Demand score** = count of same-category complaints within 500 m
   (haversine distance), normalized 0–100.
6. **Risk score** comes from the best-of-{Logistic Regression, Random
   Forest, Gradient Boosting} classifier (trained on severity, ward
   criticality, complaint age, and category), mapped back to a continuous
   0–100 score via probability-weighted bucket midpoints.
7. **Spatial impact** = proximity to existing DBSCAN hotspot polygons
   (GeoPandas/Shapely), decayed by distance.
8. **Time pending** grows the longer a complaint stays open (capped at 30 days).
9. The **Smart Priority Engine** combines all six with the fixed weights
   (30/20/15/15/10/10) into a single 0–100 score and Critical/High/Medium/Low
   bucket.
10. The **Explainability module** ranks the six weighted contributions,
    writes a natural-language explanation, and recommends a department +
    action — persisted as a `Recommendation` row.
11. Periodically (or via the Admin "Recompute All Priorities" button),
    `DBSCAN` is re-run over all complaint coordinates to refresh hotspot
    polygons and risk levels, which feeds back into step 7 for every
    complaint on the next recompute — closing the orchestration loop.
12. If a citizen submits **negative feedback** on a resolved complaint, it is
    automatically reopened and the whole pipeline (steps 2–10) re-runs.

---

## 11. Notes

- The synthetic dataset generator produces realistic, internally-consistent
  data (severity/risk correlate with category and ward criticality) so the
  ML models have real signal — no external dataset or paid API is required.
- All secrets/config live in `.env` files (see the two `.env.example`s) —
  never commit real secrets.
- `models_store/` is created automatically on first training run; delete it
  and re-run `train_models.py` to retrain from scratch.
