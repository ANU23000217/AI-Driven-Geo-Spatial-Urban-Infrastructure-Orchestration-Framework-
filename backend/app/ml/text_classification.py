"""Complaint text classification.

Pipeline: text preprocessing -> TF-IDF vectorization -> compare
Logistic Regression vs Linear SVM -> pick best by F1 -> persist both
the vectorizer and the winning model.
"""
import re
import os
import json
import joblib
import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.svm import LinearSVC
from sklearn.model_selection import train_test_split, cross_val_score
from sklearn.metrics import (
    accuracy_score, precision_score, recall_score, f1_score, confusion_matrix,
)
from sklearn.calibration import CalibratedClassifierCV

from app.config import settings

STOPWORDS = set("""
a an the is are was were be been being of on in at to for with from and or but
this that these those it its as by an so near past week days last has have had
""".split())


def preprocess_text(text: str) -> str:
    text = text.lower()
    text = re.sub(r"[^a-z0-9\s]", " ", text)
    tokens = [t for t in text.split() if t not in STOPWORDS and len(t) > 2]
    return " ".join(tokens)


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


def train_classification_models(df) -> dict:
    """Trains TF-IDF + LogisticRegression and TF-IDF + LinearSVM.

    Returns a report dict with metrics for both models and persists the
    vectorizer + best model to disk for inference.
    """
    texts = df["description"].apply(preprocess_text)
    labels_all = sorted(df["category"].unique().tolist())
    y = df["category"]

    X_train_text, X_test_text, y_train, y_test = train_test_split(
        texts, y, test_size=0.2, random_state=42, stratify=y
    )

    vectorizer = TfidfVectorizer(max_features=2000, ngram_range=(1, 2), min_df=1)
    X_train = vectorizer.fit_transform(X_train_text)
    X_test = vectorizer.transform(X_test_text)

    reports = []

    # ---- Logistic Regression ----
    logreg = LogisticRegression(max_iter=1000, C=2.0)
    logreg.fit(X_train, y_train)
    pred_lr = logreg.predict(X_test)
    cv_lr = cross_val_score(logreg, vectorizer.transform(texts), y, cv=5, scoring="accuracy")
    reports.append(("logreg", logreg, _metrics_block("TF-IDF + Logistic Regression", y_test, pred_lr, labels_all, cv_lr)))

    # ---- Linear SVM (calibrated for probability outputs) ----
    svm_base = LinearSVC(max_iter=5000, C=1.0)
    svm = CalibratedClassifierCV(svm_base, cv=3)
    svm.fit(X_train, y_train)
    pred_svm = svm.predict(X_test)
    cv_svm = cross_val_score(svm_base, vectorizer.transform(texts), y, cv=5, scoring="accuracy")
    reports.append(("svm", svm, _metrics_block("Linear SVM", y_test, pred_svm, labels_all, cv_svm)))

    # ---- Select best model by F1 ----
    best_idx = int(np.argmax([r[2]["f1_score"] for r in reports]))
    reports[best_idx][2]["is_best"] = True
    best_key, best_model, best_metrics = reports[best_idx]

    # ---- Persist ----
    os.makedirs(settings.MODEL_DIR, exist_ok=True)
    joblib.dump(vectorizer, os.path.join(settings.MODEL_DIR, "tfidf_vectorizer.joblib"))
    joblib.dump(best_model, os.path.join(settings.MODEL_DIR, "classification_best_model.joblib"))
    joblib.dump(logreg, os.path.join(settings.MODEL_DIR, "classification_logreg.joblib"))
    joblib.dump(svm, os.path.join(settings.MODEL_DIR, "classification_svm.joblib"))

    meta = {"best_model": best_key, "labels": labels_all}
    with open(os.path.join(settings.MODEL_DIR, "classification_meta.json"), "w") as f:
        json.dump(meta, f)

    return {
        "models": [r[2] for r in reports],
        "best_model": best_key,
        "labels": labels_all,
    }


def load_classification_artifacts():
    vec_path = os.path.join(settings.MODEL_DIR, "tfidf_vectorizer.joblib")
    model_path = os.path.join(settings.MODEL_DIR, "classification_best_model.joblib")
    meta_path = os.path.join(settings.MODEL_DIR, "classification_meta.json")
    if not (os.path.exists(vec_path) and os.path.exists(model_path)):
        return None, None, None
    vectorizer = joblib.load(vec_path)
    model = joblib.load(model_path)
    meta = {}
    if os.path.exists(meta_path):
        with open(meta_path) as f:
            meta = json.load(f)
    return vectorizer, model, meta


def classify_complaint(text: str):
    vectorizer, model, meta = load_classification_artifacts()
    if vectorizer is None:
        raise RuntimeError("Classification models not trained yet. Call /api/training/run first.")

    clean = preprocess_text(text)
    X = vectorizer.transform([clean])
    pred = model.predict(X)[0]

    confidence = 0.6
    if hasattr(model, "predict_proba"):
        proba = model.predict_proba(X)[0]
        confidence = float(np.max(proba))
    return {
        "category": pred,
        "confidence": round(confidence, 4),
        "model_used": meta.get("best_model", "unknown"),
    }
