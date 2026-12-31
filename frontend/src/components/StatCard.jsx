import React from "react";

export function StatCard({ label, value, icon: Icon }) {
  return (
    <div className="card stat-card">
      {Icon && (
        <div className="stat-icon">
          <Icon size={20} />
        </div>
      )}
      <div>
        <div className="stat-label">{label}</div>
        <div className="stat-value">{value}</div>
      </div>
    </div>
  );
}

export function PriorityBadge({ level }) {
  return <span className={`badge badge-${level}`}>{level}</span>;
}

export function StatusBadge({ status }) {
  return <span className="badge badge-status">{status.replace("_", " ")}</span>;
}
