import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ClipboardList, Clock, CheckCircle2, AlertTriangle, Plus } from "lucide-react";
import { getComplaints } from "../api/api";
import { StatCard } from "../components/StatCard";
import { PriorityBadge, StatusBadge } from "../components/StatCard";

export default function CitizenDashboard() {
  const [complaints, setComplaints] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getComplaints({ mine: true })
      .then((res) => setComplaints(res.data))
      .finally(() => setLoading(false));
  }, []);

  const total = complaints.length;
  const resolved = complaints.filter((c) => ["resolved", "closed"].includes(c.status)).length;
  const pending = total - resolved;
  const critical = complaints.filter((c) => c.priority_level === "Critical").length;

  return (
    <div>
      <div className="page-title">Citizen Dashboard</div>
      <div className="page-subtitle">Track your reported infrastructure issues in real time.</div>

      <div className="grid grid-4">
        <StatCard label="Total Complaints" value={total} icon={ClipboardList} />
        <StatCard label="Pending" value={pending} icon={Clock} />
        <StatCard label="Resolved" value={resolved} icon={CheckCircle2} />
        <StatCard label="Critical Priority" value={critical} icon={AlertTriangle} />
      </div>

      <div className="card">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
          <h3 style={{ margin: 0 }}>Recent Complaints</h3>
          <Link to="/citizen/submit" className="btn btn-sm"><Plus size={14} /> Submit New</Link>
        </div>

        {loading ? (
          <div className="loading">Loading...</div>
        ) : complaints.length === 0 ? (
          <div className="empty-state">You haven't submitted any complaints yet.</div>
        ) : (
          <table>
            <thead>
              <tr>
                <th>ID</th>
                <th>Category</th>
                <th>Description</th>
                <th>Priority</th>
                <th>Status</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {complaints.slice(0, 8).map((c) => (
                <tr key={c.id}>
                  <td>#{c.id}</td>
                  <td>{c.category || "—"}</td>
                  <td>{c.description.slice(0, 50)}...</td>
                  <td><PriorityBadge level={c.priority_level} /></td>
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
