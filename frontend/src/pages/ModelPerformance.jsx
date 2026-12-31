import React, { useState } from "react";
import { runTraining } from "../api/api";

function MetricsTable({ title, models }) {
  return (
    <div className="card">
      <h3 style={{ marginTop: 0 }}>{title}</h3>
      <table>
        <thead>
          <tr>
            <th>Model</th><th>Accuracy</th><th>Precision</th><th>Recall</th>
            <th>F1</th><th>CV Mean Acc.</th><th>Best</th>
          </tr>
        </thead>
        <tbody>
          {models.map((m) => (
            <tr key={m.model_name} style={m.is_best ? { background: "#f0f9f6" } : {}}>
              <td>{m.model_name}</td>
              <td>{(m.accuracy * 100).toFixed(1)}%</td>
              <td>{(m.precision * 100).toFixed(1)}%</td>
              <td>{(m.recall * 100).toFixed(1)}%</td>
              <td>{(m.f1_score * 100).toFixed(1)}%</td>
              <td>{m.cv_mean_accuracy ? (m.cv_mean_accuracy * 100).toFixed(1) + "%" : "—"}</td>
              <td>{m.is_best ? "★ Selected" : ""}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ConfusionMatrix({ title, matrix }) {
  if (!matrix) return null;
  return (
    <div className="card">
      <h4 style={{ marginTop: 0 }}>{title} — Confusion Matrix</h4>
      <table>
        <tbody>
          {matrix.map((row, i) => (
            <tr key={i}>
              {row.map((val, j) => (
                <td key={j} style={{ textAlign: "center", background: i === j ? "#eaf6f1" : "transparent" }}>
                  {val}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function ModelPerformance() {
  const [report, setReport] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const handleTrain = async () => {
    setBusy(true);
    setError("");
    try {
      const res = await runTraining(220);
      setReport(res.data);
    } catch (err) {
      setError(err.response?.data?.detail || "Training failed.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <div className="page-title">Model Performance</div>
      <div className="page-subtitle">
        Train and compare classification / risk models. Best model of each type is auto-selected for inference.
      </div>

      <div className="card">
        <button className="btn" disabled={busy} onClick={handleTrain}>
          {busy ? "Training on 220 synthetic records..." : "Train / Re-train All Models"}
        </button>
        {error && <div className="auth-error" style={{ marginTop: 12 }}>{error}</div>}
      </div>

      {report && (
        <>
          <MetricsTable title="Complaint Classification (TF-IDF + Logistic Regression vs Linear SVM)" models={report.classification_models} />
          <MetricsTable title="Risk Prediction (Logistic Regression vs Random Forest vs Gradient Boosting)" models={report.risk_models} />

          <div className="grid grid-2">
            {report.classification_models.map((m) => (
              m.is_best && <ConfusionMatrix key={m.model_name} title={m.model_name} matrix={m.confusion_matrix} />
            ))}
            {report.risk_models.map((m) => (
              m.is_best && <ConfusionMatrix key={m.model_name} title={m.model_name} matrix={m.confusion_matrix} />
            ))}
          </div>

          <div className="card">
            <p><strong>Best classification model:</strong> {report.best_classification_model}</p>
            <p><strong>Best risk model:</strong> {report.best_risk_model}</p>
            <p><strong>Training samples used:</strong> {report.training_samples}</p>
          </div>
        </>
      )}
    </div>
  );
}
