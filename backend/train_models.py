"""Standalone CLI to train and persist the classification and risk models
without going through the API. Useful for quick local testing.

Usage:
    cd backend
    python train_models.py
"""
import sys
import os
import json
sys.path.insert(0, os.path.dirname(__file__))

from app.ml import data_generator, text_classification, risk_model


def main():
    print("Generating synthetic training dataset (220 records)...")
    df = data_generator.generate_complaints(n=220)
    print(f"Dataset shape: {df.shape}")

    print("\n=== Training complaint classification models (TF-IDF + LogReg vs Linear SVM) ===")
    cls_report = text_classification.train_classification_models(df)
    print(json.dumps(cls_report["models"], indent=2))
    print(f"Best classification model: {cls_report['best_model']}")

    print("\n=== Training risk prediction models (LogReg vs Random Forest vs Gradient Boosting) ===")
    risk_report = risk_model.train_risk_models(df)
    print(json.dumps(risk_report["models"], indent=2))
    print(f"Best risk model: {risk_report['best_model']}")

    print("\nAll models trained and saved to ./models_store/")


if __name__ == "__main__":
    main()
