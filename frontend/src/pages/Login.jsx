import React, { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { Radar, Sparkles, Map, Cpu, ArrowRight } from "lucide-react";
import { useAuth } from "../context/AuthContext";

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("citizen@demo.com");
  const [password, setPassword] = useState("citizen123");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const roleHome = { citizen: "/citizen", authority: "/authority", admin: "/admin" };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const user = await login(email, password);
      navigate(roleHome[user.role] || "/");
    } catch (err) {
      setError(err.response?.data?.detail || "Login failed. Check your credentials.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-wrapper">
      <div className="auth-hero">
        <div className="hero-pill">
          <Sparkles size={14} /> AI-powered civic infrastructure triage
        </div>
        <h1>
          Every issue, <span className="accent">prioritized</span> the moment it's reported.
        </h1>
        <p className="lead">
          Automatic classification, DBSCAN hotspot detection, and an explainable
          priority engine turn citizen reports into ranked, routed, trackable
          municipal action — in real time.
        </p>
        <div className="hero-stats">
          <div>
            <div className="stat-num">8</div>
            <div className="stat-lbl">Issue Categories</div>
          </div>
          <div>
            <div className="stat-num">0–100</div>
            <div className="stat-lbl">Priority Scoring</div>
          </div>
          <div>
            <div className="stat-num">8</div>
            <div className="stat-lbl">City Departments</div>
          </div>
        </div>
        <div style={{ display: "flex", gap: 22, marginTop: 44, position: "relative" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12.5, color: "#cbd5e1" }}>
            <Map size={16} /> Live geospatial map
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12.5, color: "#cbd5e1" }}>
            <Cpu size={16} /> ML risk prediction
          </div>
        </div>
      </div>

      <div className="auth-form-side">
        <div className="auth-card">
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 20 }}>
            <div className="brand-badge" style={{ width: 38, height: 38 }}>
              <Radar size={19} color="#fff" />
            </div>
            <div style={{ fontWeight: 800, fontSize: 15 }}>Urban Orchestration</div>
          </div>

          <h1>Welcome back</h1>
          <div className="sub">Sign in to your municipal account</div>

          {error && <div className="auth-error">{error}</div>}

          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label>Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
            <div className="form-group">
              <label>Password</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>
            <button className="btn" style={{ width: "100%", justifyContent: "center" }} disabled={loading}>
              {loading ? "Signing in..." : <>Sign In <ArrowRight size={16} /></>}
            </button>
          </form>

          <div className="auth-switch">
            Don't have an account? <Link to="/register">Register here</Link>
          </div>
          <div className="demo-hint">
            <strong>Demo accounts</strong><br />
            citizen@demo.com / citizen123<br />
            authority@demo.com / authority123<br />
            admin@demo.com / admin123
          </div>
        </div>
      </div>
    </div>
  );
}
