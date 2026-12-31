"""Risk prediction models.

Frames risk as a 3-class classification problem (Low / Medium / High risk
bucket) derived from the continuous risk_score in the synthetic dataset,
so we can report accuracy/precision/recall/F1/confusion-matrix the same
way as the text classifier, while also exposing a continuous predicted
risk score (0-100) for use in the priority formula.
"""
import os
import json
import joblib
import numpy as np
import pandas as pd
from sklearn.linear_model import LogisticRegression
from sklearn.ensemble import RandomForestClassifier, GradientBoostingClassifier
from sklearn.model_selection import train_test_split, cross_val_score
from sklearn.preprocessing import StandardScaler, LabelEncoder
from sklearn.metrics import (
    accuracy_score, precision_score, recall_score, f1_score, confusion_matrix,
)

from app.config import settings

FEATURE_COLUMNS = ["severity", "ward_criticality", "age_days", "category_code"]


def _bucket_risk(score: float) -> str:
    if score >= 70:
        return "High"
    if score >= 40:
        return "Medium"
    return "Low"


def build_feature_frame(df: pd.DataFrame, category_encoder: LabelEncoder = None):
    df = df.copy()
    if category_encoder is None:
        category_encoder = LabelEncoder()
        df["category_code"] = category_encoder.fit_transform(df["category"])
    else:
        df["category_code"] = category_encoder.transform(df["category"])
    df["risk_bucket"] = df["risk_score"].apply(_bucket_risk)
    return df, category_encoder


def _metrics_block(name, y_true, y_pred, labels, cv_scores=None):
    return {
        "model_name": name,
        "accuracy": round(float(accuracy_score(y_true, y_pred)), 4),
        "precision": round(float(precision_score(y_true, y_pred, average="weighted", zero_division=0)), 4),
        "recall": round(float(recall_score(y_true, y_pred, average="weighted", zero_division=0)), 4),
        "f1_score": round(float(f1_score(y_true, y_pred, average="weighted", zero_division=0)), 4),
        "confusion_matrix": confusion_matrix(y_true, y_pred, labels=labels).tolist(),
        "cv_mean_accuracy": round(float(np.mean(cv_scores)), 4) if cv_scores is not None else None,
        "is_best": False,
    }


def train_risk_models(df: pd.DataFrame) -> dict:
    feat_df, cat_encoder = build_feature_frame(df)
    X = feat_df[FEATURE_COLUMNS]
    y = feat_df["risk_bucket"]
    labels_all = sorted(y.unique().tolist())

    scaler = StandardScaler()
    X_scaled = scaler.fit_transform(X)

    X_train, X_test, y_train, y_test = train_test_split(
        X_scaled, y, test_size=0.2, random_state=42, stratify=y
    )

    candidates = {
        "logreg": LogisticRegression(max_iter=1000),
        "random_forest": RandomForestClassifier(n_estimators=200, max_depth=8, random_state=42),
        "gradient_boosting": GradientBoostingClassifier(n_estimators=150, max_depth=3, random_state=42),
    }
    display_names = {
        "logreg": "Logistic Regression",
        "random_forest": "Random Forest",
        "gradient_boosting": "Gradient Boosting",
    }

    reports = []
    for key, model in candidates.items():
        model.fit(X_train, y_train)
        pred = model.predict(X_test)
        cv = cross_val_score(model, X_scaled, y, cv=5, scoring="accuracy")
        reports.append((key, model, _metrics_block(display_names[key], y_test, pred, labels_all, cv)))

    best_idx = int(np.argmax([r[2]["f1_score"] for r in reports]))
    reports[best_idx][2]["is_best"] = True
    best_key, best_model, best_metrics = reports[best_idx]

    # Also fit a regression-like continuous mapping: use best classifier's
    # predicted class probabilities to derive a continuous 0-100 risk score.
    os.makedirs(settings.MODEL_DIR, exist_ok=True)
    joblib.dump(scaler, os.path.join(settings.MODEL_DIR, "risk_scaler.joblib"))
    joblib.dump(cat_encoder, os.path.join(settings.MODEL_DIR, "risk_category_encoder.joblib"))
    joblib.dump(best_model, os.path.join(settings.MODEL_DIR, "risk_best_model.joblib"))
    for key, model, _ in reports:
        joblib.dump(model, os.path.join(settings.MODEL_DIR, f"risk_{key}.joblib"))

    meta = {"best_model": best_key, "labels": labels_all, "feature_columns": FEATURE_COLUMNS}
    with open(os.path.join(settings.MODEL_DIR, "risk_meta.json"), "w") as f:
        json.dump(meta, f)

    return {
        "models": [r[2] for r in reports],
        "best_model": best_key,
        "labels": labels_all,
    }


def load_risk_artifacts():
    paths = {
        "scaler": os.path.join(settings.MODEL_DIR, "risk_scaler.joblib"),
        "encoder": os.path.join(settings.MODEL_DIR, "risk_category_encoder.joblib"),
        "model": os.path.join(settings.MODEL_DIR, "risk_best_model.joblib"),
        "meta": os.path.join(settings.MODEL_DIR, "risk_meta.json"),
    }
    if not all(os.path.exists(p) for p in paths.values()):
        return None
    scaler = joblib.load(paths["scaler"])
    encoder = joblib.load(paths["encoder"])
    model = joblib.load(paths["model"])
    with open(paths["meta"]) as f:
        meta = json.load(f)
    return {"scaler": scaler, "encoder": encoder, "model": model, "meta": meta}


BUCKET_TO_SCORE = {"Low": 20.0, "Medium": 55.0, "High": 85.0}


def predict_risk(category: str, severity: float, ward_criticality: float, age_days: int) -> dict:
    artifacts = load_risk_artifacts()
    if artifacts is None:
        raise RuntimeError("Risk models not trained yet. Call /api/training/run first.")

    encoder = artifacts["encoder"]
    try:
        category_code = int(encoder.transform([category])[0])
    except ValueError:
        category_code = 0  # unseen category fallback

    X = pd.DataFrame(
        [[severity, ward_criticality, age_days, category_code]],
        columns=FEATURE_COLUMNS,
    )
    X_scaled = artifacts["scaler"].transform(X)
    model = artifacts["model"]
    bucket = model.predict(X_scaled)[0]

    confidence = 0.6
    continuous_score = BUCKET_TO_SCORE.get(bucket, 50.0)
    if hasattr(model, "predict_proba"):
        proba = model.predict_proba(X_scaled)[0]
        confidence = float(np.max(proba))
        # blend bucket midpoints weighted by predicted probability for a smoother score
        classes = model.classes_
        continuous_score = float(sum(
            BUCKET_TO_SCORE.get(c, 50.0) * p for c, p in zip(classes, proba)
        ))

    return {
        "risk_bucket": bucket,
        "risk_score": round(continuous_score, 2),
        "confidence": round(confidence, 4),
        "model_used": artifacts["meta"].get("best_model", "unknown"),
    }
