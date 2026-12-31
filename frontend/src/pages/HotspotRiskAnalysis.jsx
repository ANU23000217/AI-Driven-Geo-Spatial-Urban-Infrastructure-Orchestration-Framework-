import React, { useEffect, useState } from "react";
import { getHotspots, detectHotspots, getComplaints, getRiskZones } from "../api/api";
import MapView, { MapLegend } from "../components/MapView";
import { useAuth } from "../context/AuthContext";

export default function HotspotRiskAnalysis() {
  const { user } = useAuth();
  const [hotspots, setHotspots] = useState([]);
  const [complaints, setComplaints] = useState([]);
  const [riskZones, setRiskZones] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [epsKm, setEpsKm] = useState(0.35);
  const [minSamples, setMinSamples] = useState(4);

  const load = () => {
    setLoading(true);
    Promise.all([getHotspots(), getComplaints({}), getRiskZones()])
      .then(([h, c, r]) => {
        setHotspots(h.data);
        setComplaints(c.data);
        setRiskZones(r.data);
      })
      .finally(() => setLoading(false));
  };

  useEffect(load, []);

  const isStaff = user && ["admin", "authority"].includes(user.role);

  const handleDetect = async () => {
    setBusy(true);
    try {
      await detectHotspots(epsKm, minSamples);
      load();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <div className="page-title">Hotspot &amp; Risk Zone Analysis</div>
      <div className="page-subtitle">DBSCAN geo-spatial clustering of complaint density by category and severity.</div>

      {isStaff && (
        <div className="card">
          <h3 style={{ marginTop: 0 }}>Run DBSCAN Detection</h3>
          <div style={{ display: "flex", gap: 16, alignItems: "flex-end", flexWrap: "wrap" }}>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label>Epsilon (km radius)</label>
              <input type="number" step="0.05" value={epsKm} onChange={(e) => setEpsKm(Number(e.target.value))} style={{ width: 120 }} />
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label>Min Samples</label>
              <input type="number" value={minSamples} onChange={(e) => setMinSamples(Number(e.target.value))} style={{ width: 120 }} />
            </div>
            <button className="btn" disabled={busy} onClick={handleDetect}>
              {busy ? "Detecting..." : "Run Hotspot Detection"}
            </button>
          </div>
        </div>
      )}

      {loading ? (
        <div className="loading">Loading...</div>
      ) : (
        <>
          <div className="card">
            <MapView complaints={complaints} hotspots={hotspots} infrastructure={[]} />
            <MapLegend />
          </div>

          <div className="grid grid-2">
            <div className="card">
              <h3 style={{ marginTop: 0 }}>Detected Hotspots ({hotspots.length})</h3>
              {hotspots.length === 0 ? (
                <div className="empty-state">No hotspots detected yet. Run detection above.</div>
              ) : (
                <table>
                  <thead>
                    <tr><th>#</th><th>Category</th><th>Complaints</th><th>Risk</th><th>Avg Priority</th></tr>
                  </thead>
                  <tbody>
                    {hotspots.map((h) => (
                      <tr key={h.id}>
                        <td>{h.cluster_label}</td>
                        <td>{h.category}</td>
                        <td>{h.complaint_count}</td>
                        <td><span className={`badge badge-${h.risk_level === "High" ? "Critical" : h.risk_level}`}>{h.risk_level}</span></td>
                        <td>{h.avg_priority}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            <div className="card">
              <h3 style={{ marginTop: 0 }}>High-Risk Zones ({riskZones.length})</h3>
              {riskZones.length === 0 ? (
                <div className="empty-state">No high-risk zones currently identified.</div>
              ) : (
                <table>
                  <thead>
                    <tr><th>Category</th><th>Complaints</th><th>Avg Priority</th></tr>
                  </thead>
                  <tbody>
                    {riskZones.map((z) => (
                      <tr key={z.id}>
                        <td>{z.category}</td>
                        <td>{z.complaint_count}</td>
                        <td>{z.avg_priority}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
