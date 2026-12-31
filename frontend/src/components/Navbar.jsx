import React from "react";
import { NavLink, useNavigate } from "react-router-dom";
import {
  LayoutDashboard, FilePlus2, ListChecks, Map, ShieldCheck,
  ListOrdered, Flame, BarChart3, Building2, Cpu, LogOut, Radar,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";

const LINKS_BY_ROLE = {
  citizen: [
    { to: "/citizen", label: "Dashboard", icon: LayoutDashboard },
    { to: "/citizen/submit", label: "Submit Complaint", icon: FilePlus2 },
    { to: "/citizen/complaints", label: "My Complaints", icon: ListChecks },
    { to: "/gis", label: "GIS Dashboard", icon: Map },
  ],
  authority: [
    { to: "/authority", label: "Authority Dashboard", icon: ShieldCheck },
    { to: "/gis", label: "GIS Dashboard", icon: Map },
    { to: "/priority", label: "Priority Management", icon: ListOrdered },
    { to: "/hotspots", label: "Hotspot / Risk Analysis", icon: Flame },
    { to: "/analytics", label: "Analytics", icon: BarChart3 },
  ],
  admin: [
    { to: "/admin", label: "Admin Dashboard", icon: LayoutDashboard },
    { to: "/gis", label: "GIS Dashboard", icon: Map },
    { to: "/priority", label: "Priority Management", icon: ListOrdered },
    { to: "/hotspots", label: "Hotspot / Risk Analysis", icon: Flame },
    { to: "/analytics", label: "Analytics", icon: BarChart3 },
    { to: "/infrastructure", label: "Infrastructure", icon: Building2 },
    { to: "/model-performance", label: "Model Performance", icon: Cpu },
  ],
};

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  if (!user) return null;
  const links = LINKS_BY_ROLE[user.role] || [];

  return (
    <div className="navbar">
      <div className="brand">
        <div className="brand-badge">
          <Radar size={18} color="#fff" />
        </div>
        <div className="brand-text">
          Urban Orchestration
          <small>Geo-Spatial AI Platform</small>
        </div>
      </div>
      <div className="nav-links">
        {links.map((l) => {
          const Icon = l.icon;
          return (
            <NavLink
              key={l.to}
              to={l.to}
              end={l.to === "/citizen" || l.to === "/authority" || l.to === "/admin"}
              className={({ isActive }) => "nav-link" + (isActive ? " active" : "")}
            >
              <Icon size={17} />
              {l.label}
            </NavLink>
          );
        })}
      </div>
      <div className="user-box">
        <div className="user-name">{user.full_name}</div>
        <span className="user-role">{user.role}</span>
        <button
          className="logout-btn"
          onClick={() => {
            logout();
            navigate("/login");
          }}
        >
          <LogOut size={13} style={{ verticalAlign: "-2px", marginRight: 6 }} />
          Log out
        </button>
      </div>
    </div>
  );
}
