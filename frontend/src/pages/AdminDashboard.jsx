import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ClipboardList, PercentCircle, Target, Flame, Cpu, Building2, BarChart3,
} from "lucide-react";
import {
  getKpis, runTraining, detectHotspots, recomputeAllPriorities, getTrainingStatus,
} from "../api/api";
import { StatCard } from "../components/StatCard";

export default function AdminDashboard() {
  const [kpis, setKpis] = useState(null);
  const [trainingStatus, setTrainingStatus] = useState(null);
  const [loading, setLoading] = useState(true);
  const [actionMsg, setActionMsg] = useState("");
  const [busy, setBusy] = useState(false);

  const load = () => {
    setLoading(true);
    Promise.all([getKpis(), getTrainingStatus()])
      .then(([k, t]) => {
        setKpis(k.data);
        setTrainingStatus(t.data);
      })
      .finally(() => setLoading(false));
  };

  useEffect(load, []);

  const runAction = async (label, fn) => {
    setBusy(true);
    setActionMsg(`Running ${label}...`);
    try {
      const res = await fn();
      setActionMsg(`${label} completed successfully.`);
      load();
      return res;
    } catch (err) {
      setActionMsg(`${label} failed: ${err.response?.data?.detail || err.message}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <div className="page-title">Admin Dashboard</div>
      <div className="page-subtitle">System-wide control panel for the orchestration platform.</div>

      {loading ? (
        <div className="loading">Loading...</div>
      ) : (
        <div className="grid grid-4">
          <StatCard label="Total Complaints" value={kpis.total_complaints} icon={ClipboardList} />
          <StatCard label="Resolution Rate" value={`${kpis.resolution_rate}%`} icon={PercentCircle} />
          <StatCard label="Avg Priority Score" value={kpis.avg_priority_score} icon={Target} />
          <StatCard label="Active Hotspots" value={kpis.hotspot_count} icon={Flame} />
        </div>
      )}

      <div className="card">
        <h3 style={{ marginTop: 0 }}>ML Model Status</h3>
        {trainingStatus && (
          <p>
            Classification models: <strong>{trainingStatus.classification_ready ? "Trained ✔" : "Not trained"}</strong>
            {" "}(best: {trainingStatus.best_classification_model || "—"}) &nbsp;|&nbsp;
            Risk models: <strong>{trainingStatus.risk_ready ? "Trained ✔" : "Not trained"}</strong>
            {" "}(best: {trainingStatus.best_risk_model || "—"})
          </p>
        )}
        <Link to="/model-performance" className="btn btn-sm btn-secondary">View Full Model Performance →</Link>
      </div>

      <div className="card">
        <h3 style={{ marginTop: 0 }}>Pipeline Controls</h3>
        <p style={{ fontSize: 13, color: "#64757c" }}>
          Run these in order for a fresh setup: Train Models → Recompute Priorities → Detect Hotspots.
        </p>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <button className="btn" disabled={busy} onClick={() => runAction("Model Training", () => runTraining(220))}>
            Train ML Models
          </button>
          <button className="btn btn-accent" disabled={busy} onClick={() => runAction("Priority Recompute", recomputeAllPriorities)}>
            Recompute All Priorities
          </button>
          <button className="btn btn-secondary" disabled={busy} onClick={() => runAction("Hotspot Detection", () => detectHotspots(0.35, 4))}>
            Run DBSCAN Hotspot Detection
          </button>
        </div>
        {actionMsg && <div style={{ marginTop: 12, fontSize: 13.5 }}>{actionMsg}</div>}
      </div>

      <div className="grid grid-3">
        <Link to="/infrastructure" className="card hoverable" style={{ cursor: "pointer" }}>
          <Building2 size={20} color="#2563eb" style={{ marginBottom: 8 }} />
          <h4 style={{ margin: 0 }}>Infrastructure Management →</h4>
          <p style={{ color: "#64748b", fontSize: 13 }}>Add/remove municipal assets.</p>
        </Link>
        <Link to="/hotspots" className="card hoverable" style={{ cursor: "pointer" }}>
          <Flame size={20} color="#2563eb" style={{ marginBottom: 8 }} />
          <h4 style={{ margin: 0 }}>Hotspot / Risk Analysis →</h4>
          <p style={{ color: "#64748b", fontSize: 13 }}>Review DBSCAN clusters and risk zones.</p>
        </Link>
        <Link to="/analytics" className="card hoverable" style={{ cursor: "pointer" }}>
          <BarChart3 size={20} color="#2563eb" style={{ marginBottom: 8 }} />
          <h4 style={{ margin: 0 }}>Analytics →</h4>
          <p style={{ color: "#64748b", fontSize: 13 }}>Trends, KPIs and ward-wise breakdowns.</p>
        </Link>
      </div>
    </div>
  );
}
