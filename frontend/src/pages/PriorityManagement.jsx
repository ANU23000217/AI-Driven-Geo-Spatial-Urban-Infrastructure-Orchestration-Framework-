import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getPriorityQueue, recomputeAllPriorities } from "../api/api";
import { PriorityBadge, StatusBadge } from "../components/StatCard";

export default function PriorityManagement() {
  const [queue, setQueue] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [levelFilter, setLevelFilter] = useState("");

  const load = () => {
    setLoading(true);
    getPriorityQueue().then((res) => setQueue(res.data)).finally(() => setLoading(false));
  };

  useEffect(load, []);

  const handleRecompute = async () => {
    setBusy(true);
    try {
      await recomputeAllPriorities();
      load();
    } finally {
      setBusy(false);
    }
  };

  const filtered = levelFilter ? queue.filter((c) => c.priority_level === levelFilter) : queue;

  const counts = {
    Critical: queue.filter((c) => c.priority_level === "Critical").length,
    High: queue.filter((c) => c.priority_level === "High").length,
    Medium: queue.filter((c) => c.priority_level === "Medium").length,
    Low: queue.filter((c) => c.priority_level === "Low").length,
  };

  return (
    <div>
      <div className="page-title">Smart Priority Management</div>
      <div className="page-subtitle">
        Priority = 30% Risk + 20% Severity + 15% Demand + 15% Location Criticality + 10% Spatial Impact + 10% Time Pending
      </div>

      <div className="grid grid-4">
        {Object.entries(counts).map(([level, count]) => (
          <div className="card stat-card" key={level}>
            <div className="stat-label"><PriorityBadge level={level} /></div>
            <div className="stat-value">{count}</div>
          </div>
        ))}
      </div>

      <div className="filter-bar">
        <select value={levelFilter} onChange={(e) => setLevelFilter(e.target.value)}>
          <option value="">All priority levels</option>
          <option value="Critical">Critical</option>
          <option value="High">High</option>
          <option value="Medium">Medium</option>
          <option value="Low">Low</option>
        </select>
        <button className="btn" disabled={busy} onClick={handleRecompute}>
          {busy ? "Recomputing..." : "Re-prioritize All (Run AI/GIS Pipeline)"}
        </button>
      </div>

      <div className="card">
        {loading ? (
          <div className="loading">Loading...</div>
        ) : filtered.length === 0 ? (
          <div className="empty-state">No complaints match this filter.</div>
        ) : (
          <table>
            <thead>
              <tr>
                <th>ID</th><th>Category</th><th>Description</th>
                <th>Risk</th><th>Severity</th><th>Demand</th><th>Loc. Crit.</th>
                <th>Spatial</th><th>Time</th><th>Priority</th><th>Status</th><th></th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((c) => (
                <tr key={c.id}>
                  <td>#{c.id}</td>
                  <td>{c.category || "—"}</td>
                  <td>{c.description.slice(0, 40)}...</td>
                  <td>{c.risk_score}</td>
                  <td>{c.severity}</td>
                  <td>{c.demand_score}</td>
                  <td>{c.location_criticality}</td>
                  <td>{c.spatial_impact_score}</td>
                  <td>{c.time_pending_score}</td>
                  <td><PriorityBadge level={c.priority_level} /> {c.priority_score}</td>
                  <td><StatusBadge status={c.status} /></td>
                  <td><Link to={`/complaints/${c.id}`}>View →</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
