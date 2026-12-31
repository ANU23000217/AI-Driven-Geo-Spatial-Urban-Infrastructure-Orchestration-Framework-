import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getComplaints } from "../api/api";
import { PriorityBadge, StatusBadge } from "../components/StatCard";

export default function MyComplaints() {
  const [complaints, setComplaints] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("");

  const load = () => {
    setLoading(true);
    const params = { mine: true };
    if (statusFilter) params.status_filter = statusFilter;
    getComplaints(params).then((res) => setComplaints(res.data)).finally(() => setLoading(false));
  };

  useEffect(load, [statusFilter]);

  return (
    <div>
      <div className="page-title">My Complaints</div>
      <div className="page-subtitle">All infrastructure issues you have reported.</div>

      <div className="filter-bar">
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="">All statuses</option>
          <option value="submitted">Submitted</option>
          <option value="classified">Classified</option>
          <option value="assigned">Assigned</option>
          <option value="in_progress">In Progress</option>
          <option value="resolved">Resolved</option>
          <option value="closed">Closed</option>
          <option value="reopened">Reopened</option>
        </select>
      </div>

      <div className="card">
        {loading ? (
          <div className="loading">Loading...</div>
        ) : complaints.length === 0 ? (
          <div className="empty-state">No complaints found.</div>
        ) : (
          <table>
            <thead>
              <tr>
                <th>ID</th><th>Category</th><th>Description</th>
                <th>Priority</th><th>Status</th><th>Submitted</th><th></th>
              </tr>
            </thead>
            <tbody>
              {complaints.map((c) => (
                <tr key={c.id}>
                  <td>#{c.id}</td>
                  <td>{c.category || "—"}</td>
                  <td>{c.description.slice(0, 60)}...</td>
                  <td><PriorityBadge level={c.priority_level} /></td>
                  <td><StatusBadge status={c.status} /></td>
                  <td>{new Date(c.created_at).toLocaleDateString()}</td>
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
