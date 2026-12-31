import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ClipboardList, PercentCircle, AlertTriangle, Flame } from "lucide-react";
import { getKpis, getPriorityQueue } from "../api/api";
import { StatCard, PriorityBadge, StatusBadge } from "../components/StatCard";

export default function AuthorityDashboard() {
  const [kpis, setKpis] = useState(null);
  const [queue, setQueue] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([getKpis(), getPriorityQueue()])
      .then(([k, q]) => {
        setKpis(k.data);
        setQueue(q.data);
      })
      .finally(() => setLoading(false));
  }, []);

  return (
    <div>
      <div className="page-title">Authority Dashboard</div>
      <div className="page-subtitle">Municipal complaint intake and priority overview.</div>

      {loading ? (
        <div className="loading">Loading...</div>
      ) : (
        <>
          <div className="grid grid-4">
            <StatCard label="Total Complaints" value={kpis.total_complaints} icon={ClipboardList} />
            <StatCard label="Resolution Rate" value={`${kpis.resolution_rate}%`} icon={PercentCircle} />
            <StatCard label="Critical Priority" value={kpis.critical_count} icon={AlertTriangle} />
            <StatCard label="Active Hotspots" value={kpis.hotspot_count} icon={Flame} />
          </div>

          <div className="card">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
              <h3 style={{ margin: 0 }}>Top of Priority Queue</h3>
              <Link to="/priority" className="btn btn-sm">Manage Priorities →</Link>
            </div>
            {queue.length === 0 ? (
              <div className="empty-state">No open complaints.</div>
            ) : (
              <table>
                <thead>
                  <tr>
                    <th>ID</th><th>Category</th><th>Description</th>
                    <th>Priority</th><th>Score</th><th>Status</th><th></th>
                  </tr>
                </thead>
                <tbody>
                  {queue.slice(0, 10).map((c) => (
                    <tr key={c.id}>
                      <td>#{c.id}</td>
                      <td>{c.category || "—"}</td>
                      <td>{c.description.slice(0, 50)}...</td>
                      <td><PriorityBadge level={c.priority_level} /></td>
                      <td>{c.priority_score}</td>
                      <td><StatusBadge status={c.status} /></td>
                      <td><Link to={`/complaints/${c.id}`}>View →</Link></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </>
      )}
    </div>
  );
}
