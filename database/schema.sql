-- ==========================================================
-- AI-Driven Geo-Spatial Urban Infrastructure Orchestration
-- PostgreSQL + PostGIS Schema
-- ==========================================================

CREATE EXTENSION IF NOT EXISTS postgis;

-- ----------------------------------------------------------
-- USERS
-- ----------------------------------------------------------
CREATE TABLE IF NOT EXISTS users (
    id              SERIAL PRIMARY KEY,
    full_name       VARCHAR(150) NOT NULL,
    email           VARCHAR(150) UNIQUE NOT NULL,
    hashed_password VARCHAR(255) NOT NULL,
    role            VARCHAR(20) NOT NULL DEFAULT 'citizen'  -- citizen | authority | admin
        CHECK (role IN ('citizen', 'authority', 'admin')),
    phone           VARCHAR(20),
    ward_id         INTEGER,
    is_active       BOOLEAN DEFAULT TRUE,
    created_at      TIMESTAMP DEFAULT NOW()
);

-- ----------------------------------------------------------
-- WARDS
-- ----------------------------------------------------------
CREATE TABLE IF NOT EXISTS wards (
    id              SERIAL PRIMARY KEY,
    name            VARCHAR(150) NOT NULL,
    ward_number     INTEGER UNIQUE NOT NULL,
    population      INTEGER DEFAULT 0,
    criticality_score DOUBLE PRECISION DEFAULT 50.0, -- 0-100 baseline infra criticality
    boundary        GEOMETRY(POLYGON, 4326),
    centroid        GEOMETRY(POINT, 4326),
    created_at      TIMESTAMP DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_wards_boundary ON wards USING GIST (boundary);
CREATE INDEX IF NOT EXISTS idx_wards_centroid ON wards USING GIST (centroid);

ALTER TABLE users
    ADD CONSTRAINT fk_users_ward FOREIGN KEY (ward_id) REFERENCES wards(id);

-- ----------------------------------------------------------
-- INFRASTRUCTURE
-- ----------------------------------------------------------
CREATE TABLE IF NOT EXISTS infrastructure (
    id              SERIAL PRIMARY KEY,
    name            VARCHAR(200) NOT NULL,
    category        VARCHAR(50) NOT NULL, -- road, water, electricity, sewage, streetlight, park, drainage
    condition       VARCHAR(20) DEFAULT 'good' CHECK (condition IN ('good','fair','poor','critical')),
    age_years       INTEGER DEFAULT 0,
    ward_id         INTEGER REFERENCES wards(id),
    location        GEOMETRY(POINT, 4326) NOT NULL,
    last_inspected  DATE,
    created_at      TIMESTAMP DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_infra_location ON infrastructure USING GIST (location);
CREATE INDEX IF NOT EXISTS idx_infra_ward ON infrastructure (ward_id);

-- ----------------------------------------------------------
-- COMPLAINTS
-- ----------------------------------------------------------
CREATE TABLE IF NOT EXISTS complaints (
    id                    SERIAL PRIMARY KEY,
    citizen_id            INTEGER REFERENCES users(id),
    ward_id               INTEGER REFERENCES wards(id),
    description           TEXT NOT NULL,
    image_url             VARCHAR(500),
    location              GEOMETRY(POINT, 4326) NOT NULL,

    -- AI classification outputs
    category              VARCHAR(50),          -- predicted category
    classification_model  VARCHAR(50),          -- which model was used (tfidf_logreg | tfidf_svm)
    classification_confidence DOUBLE PRECISION,

    severity              DOUBLE PRECISION DEFAULT 0,   -- 0-100
    risk_score            DOUBLE PRECISION DEFAULT 0,   -- 0-100 model output
    demand_score          DOUBLE PRECISION DEFAULT 0,   -- 0-100 (nearby complaint density)
    location_criticality  DOUBLE PRECISION DEFAULT 0,   -- 0-100 (ward criticality)
    spatial_impact_score  DOUBLE PRECISION DEFAULT 0,   -- 0-100 (hotspot proximity)
    time_pending_score    DOUBLE PRECISION DEFAULT 0,   -- 0-100 (grows with age)

    priority_score        DOUBLE PRECISION DEFAULT 0,   -- 0-100 weighted final score
    priority_level        VARCHAR(20) DEFAULT 'Low' CHECK (priority_level IN ('Critical','High','Medium','Low')),

    department            VARCHAR(100),
    status                VARCHAR(30) DEFAULT 'submitted'
        CHECK (status IN ('submitted','classified','assigned','in_progress','resolved','closed','reopened')),

    hotspot_id            INTEGER,

    created_at            TIMESTAMP DEFAULT NOW(),
    updated_at            TIMESTAMP DEFAULT NOW(),
    resolved_at           TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_complaints_location ON complaints USING GIST (location);
CREATE INDEX IF NOT EXISTS idx_complaints_ward ON complaints (ward_id);
CREATE INDEX IF NOT EXISTS idx_complaints_status ON complaints (status);
CREATE INDEX IF NOT EXISTS idx_complaints_priority ON complaints (priority_level);
CREATE INDEX IF NOT EXISTS idx_complaints_created ON complaints (created_at);

-- ----------------------------------------------------------
-- HOTSPOTS (DBSCAN cluster output)
-- ----------------------------------------------------------
CREATE TABLE IF NOT EXISTS hotspots (
    id              SERIAL PRIMARY KEY,
    cluster_label   INTEGER NOT NULL,
    category        VARCHAR(50),
    complaint_count INTEGER DEFAULT 0,
    centroid        GEOMETRY(POINT, 4326),
    boundary        GEOMETRY(POLYGON, 4326),  -- convex hull of member points
    risk_level      VARCHAR(20) DEFAULT 'Medium',
    avg_priority    DOUBLE PRECISION DEFAULT 0,
    generated_at    TIMESTAMP DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_hotspots_centroid ON hotspots USING GIST (centroid);
CREATE INDEX IF NOT EXISTS idx_hotspots_boundary ON hotspots USING GIST (boundary);

ALTER TABLE complaints
    ADD CONSTRAINT fk_complaints_hotspot FOREIGN KEY (hotspot_id) REFERENCES hotspots(id);

-- ----------------------------------------------------------
-- RECOMMENDATIONS (explainable AI output)
-- ----------------------------------------------------------
CREATE TABLE IF NOT EXISTS recommendations (
    id                  SERIAL PRIMARY KEY,
    complaint_id        INTEGER REFERENCES complaints(id) ON DELETE CASCADE,
    recommended_department VARCHAR(100),
    recommended_action  TEXT,
    explanation         JSONB,       -- feature contributions {feature: weight}
    confidence          DOUBLE PRECISION,
    created_at          TIMESTAMP DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_recommendations_complaint ON recommendations (complaint_id);

-- ----------------------------------------------------------
-- FEEDBACK
-- ----------------------------------------------------------
CREATE TABLE IF NOT EXISTS feedback (
    id              SERIAL PRIMARY KEY,
    complaint_id    INTEGER REFERENCES complaints(id) ON DELETE CASCADE,
    citizen_id      INTEGER REFERENCES users(id),
    rating          INTEGER CHECK (rating BETWEEN 1 AND 5),
    satisfied       BOOLEAN,
    comments        TEXT,
    reopened        BOOLEAN DEFAULT FALSE,
    created_at      TIMESTAMP DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_feedback_complaint ON feedback (complaint_id);

-- ==========================================================
-- Trigger: auto-update updated_at on complaints
-- ==========================================================
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_complaints_updated_at ON complaints;
CREATE TRIGGER trg_complaints_updated_at
BEFORE UPDATE ON complaints
FOR EACH ROW EXECUTE FUNCTION set_updated_at();
