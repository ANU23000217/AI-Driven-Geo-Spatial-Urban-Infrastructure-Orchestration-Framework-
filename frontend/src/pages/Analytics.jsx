import React, { useEffect, useState } from "react";
import {
  BarChart, Bar, LineChart, Line, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
} from "recharts";
import { ClipboardList, PercentCircle, Target, Flame } from "lucide-react";
import { getKpis, getTrends, getWardAnalysis } from "../api/api";
import { StatCard } from "../components/StatCard";

const COLORS = ["#0f5b78", "#16a085", "#e08a2e", "#d64545", "#d6b93b", "#4c9a5b", "#3f6fa8", "#8e6cae"];

export default function Analytics() {
  const [kpis, setKpis] = useState(null);
  const [trends, setTrends] = useState(null);
  const [wardAnalysis, setWardAnalysis] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([getKpis(), getTrends(), getWardAnalysis()])
      .then(([k, t, w]) => {
        setKpis(k.data);
        setTrends(t.data);
        setWardAnalysis(w.data);
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="loading">Loading analytics...</div>;

  const categoryData = Object.entries(kpis.by_category).map(([name, value]) => ({ name, value }));
  const statusData = Object.entries(kpis.by_status).map(([name, value]) => ({ name, value }));

  return (
    <div>
      <div className="page-title">Analytics &amp; Insights</div>
      <div className="page-subtitle">Municipal complaint trends, category breakdowns, and ward-wise performance.</div>

      <div className="grid grid-4">
        <StatCard label="Total Complaints" value={kpis.total_complaints} icon={ClipboardList} />
        <StatCard label="Resolution Rate" value={`${kpis.resolution_rate}%`} icon={PercentCircle} />
        <StatCard label="Avg Priority Score" value={kpis.avg_priority_score} icon={Target} />
        <StatCard label="Detected Hotspots" value={kpis.hotspot_count} icon={Flame} />
      </div>

      <div className="grid grid-2">
        <div className="card">
          <h3 style={{ marginTop: 0 }}>Complaints by Category</h3>
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={categoryData}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="name" tick={{ fontSize: 11 }} angle={-20} textAnchor="end" height={70} />
              <YAxis />
              <Tooltip />
              <Bar dataKey="value" fill="#0f5b78" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="card">
          <h3 style={{ marginTop: 0 }}>Complaints by Status</h3>
          <ResponsiveContainer width="100%" height={280}>
            <PieChart>
              <Pie data={statusData} dataKey="value" nameKey="name" outerRadius={95} label>
                {statusData.map((entry, idx) => (
                  <Cell key={idx} fill={COLORS[idx % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip />
              <Legend />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="card">
        <h3 style={{ marginTop: 0 }}>Daily Complaint Volume</h3>
        {trends.daily.length === 0 ? (
          <div className="empty-state">Not enough data yet.</div>
        ) : (
          <ResponsiveContainer width="100%" height={260}>
            <LineChart data={trends.daily}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="date" tick={{ fontSize: 10 }} />
              <YAxis />
              <Tooltip />
              <Line type="monotone" dataKey="count" stroke="#16a085" strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        )}
      </div>

      <div className="card">
        <h3 style={{ marginTop: 0 }}>Category Trend Direction</h3>
        <table>
          <thead>
            <tr><th>Category</th><th>Total</th><th>Trend</th></tr>
          </thead>
          <tbody>
            {trends.by_category.map((c) => (
              <tr key={c.category}>
                <td>{c.category}</td>
                <td>{c.count}</td>
                <td style={{
                  color: c.direction === "increasing" ? "#d64545" : c.direction === "decreasing" ? "#4c9a5b" : "#64757c",
                  fontWeight: 600,
                }}>
                  {c.direction === "increasing" ? "▲ Increasing" : c.direction === "decreasing" ? "▼ Decreasing" : "— Stable"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="card">
        <h3 style={{ marginTop: 0 }}>Ward-Wise Analysis</h3>
        <table>
          <thead>
            <tr>
              <th>Ward</th><th>Criticality</th><th>Total Complaints</th>
              <th>Avg Priority</th><th>Resolution Rate</th>
            </tr>
          </thead>
          <tbody>
            {wardAnalysis.map((w) => (
              <tr key={w.ward_id}>
                <td>{w.name} (#{w.ward_number})</td>
                <td>{w.criticality_score}</td>
                <td>{w.total_complaints}</td>
                <td>{w.avg_priority}</td>
                <td>{w.resolution_rate}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
