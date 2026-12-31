import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ClipboardList, Flame, AlertTriangle, Building2 } from "lucide-react";
import { getComplaints, getHotspots, getInfrastructure } from "../api/api";
import MapView, { MapLegend } from "../components/MapView";
import { StatCard, PriorityBadge, StatusBadge } from "../components/StatCard";

export default function GISDashboard() {
  const [complaints, setComplaints] = useState([]);
  const [hotspots, setHotspots] = useState([]);
  const [infrastructure, setInfrastructure] = useState([]);
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([getComplaints({}), getHotspots(), getInfrastructure({})])
      .then(([c, h, i]) => {
        setComplaints(c.data);
        setHotspots(h.data);
        setInfrastructure(i.data);
      })
      .finally(() => setLoading(false));
  }, []);

  return (
    <div>
      <div className="page-title">GIS Intelligence Dashboard</div>
      <div className="page-subtitle">
        Live map of citizen complaints, DBSCAN hotspots, and municipal infrastructure.
      </div>

      <div className="grid grid-4">
        <StatCard label="Total Complaints" value={complaints.length} icon={ClipboardList} />
        <StatCard label="Detected Hotspots" value={hotspots.length} icon={Flame} />
        <StatCard label="High-Risk Zones" value={hotspots.filter((h) => h.risk_level === "High").length} icon={AlertTriangle} />
        <StatCard label="Infrastructure Assets" value={infrastructure.length} icon={Building2} />
      </div>

      {loading ? (
        <div className="loading">Loading map data...</div>
      ) : (
        <div className="card">
          <MapView
            complaints={complaints}
            hotspots={hotspots}
            infrastructure={infrastructure}
            onComplaintClick={setSelected}
          />
          <MapLegend />
        </div>
      )}

      {selected && (
        <div className="card">
          <h3 style={{ marginTop: 0 }}>Selected Complaint #{selected.id}</h3>
          <p>{selected.description}</p>
          <p>
            <PriorityBadge level={selected.priority_level} /> &nbsp;
            <StatusBadge status={selected.status} /> &nbsp;
            Category: <strong>{selected.category}</strong>
          </p>
          <Link to={`/complaints/${selected.id}`} className="btn btn-sm">View Full Details →</Link>
        </div>
      )}
    </div>
  );
}
