import React, { useState, useEffect } from "react";
import { useNavigate, Link } from "react-router-dom";
import { Radar, Sparkles, ShieldCheck, ArrowRight } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { getWards } from "../api/api";

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    full_name: "",
    email: "",
    password: "",
    role: "citizen",
    phone: "",
    ward_id: "",
  });
  const [wards, setWards] = useState([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const roleHome = { citizen: "/citizen", authority: "/authority", admin: "/admin" };

  useEffect(() => {
    getWards().then((res) => setWards(res.data)).catch(() => {});
  }, []);

  const update = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const payload = { ...form, ward_id: form.ward_id ? Number(form.ward_id) : null };
      const user = await register(payload);
      navigate(roleHome[user.role] || "/");
    } catch (err) {
      setError(err.response?.data?.detail || "Registration failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-wrapper">
      <div className="auth-hero">
        <div className="hero-pill">
          <Sparkles size={14} /> Join the platform
        </div>
        <h1>
          Report it once. <span className="accent">We'll route it right.</span>
        </h1>
        <p className="lead">
          Every account gets a role-tailored dashboard — citizens track their
          own reports, authorities manage the priority queue, and admins run
          the full AI/GIS pipeline.
        </p>
        <div style={{ display: "flex", flexDirection: "column", gap: 16, marginTop: 10 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 13.5, color: "#e2e8f0" }}>
            <ShieldCheck size={18} color="#7dd3fc" /> Role-based access for citizens, authorities & admins
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 13.5, color: "#e2e8f0" }}>
            <ShieldCheck size={18} color="#7dd3fc" /> Transparent, explainable priority scoring
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 13.5, color: "#e2e8f0" }}>
            <ShieldCheck size={18} color="#7dd3fc" /> Live map of complaints, hotspots & infrastructure
          </div>
        </div>
      </div>

      <div className="auth-form-side">
        <div className="auth-card" style={{ maxWidth: 440 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 20 }}>
            <div className="brand-badge" style={{ width: 38, height: 38 }}>
              <Radar size={19} color="#fff" />
            </div>
            <div style={{ fontWeight: 800, fontSize: 15 }}>Urban Orchestration</div>
          </div>

          <h1>Create your account</h1>
          <div className="sub">Register as a citizen, authority, or admin</div>

          {error && <div className="auth-error">{error}</div>}

          <form onSubmit={handleSubmit}>
            <div className="grid grid-2" style={{ gap: 14 }}>
              <div className="form-group">
                <label>Full Name</label>
                <input value={form.full_name} onChange={update("full_name")} required />
              </div>
              <div className="form-group">
                <label>Phone (optional)</label>
                <input value={form.phone} onChange={update("phone")} />
              </div>
            </div>
            <div className="form-group">
              <label>Email</label>
              <input type="email" value={form.email} onChange={update("email")} required />
            </div>
            <div className="form-group">
              <label>Password</label>
              <input type="password" value={form.password} onChange={update("password")} required minLength={6} />
            </div>
            <div className="grid grid-2" style={{ gap: 14 }}>
              <div className="form-group">
                <label>Role</label>
                <select value={form.role} onChange={update("role")}>
                  <option value="citizen">Citizen</option>
                  <option value="authority">Authority</option>
                  <option value="admin">Admin</option>
                </select>
              </div>
              <div className="form-group">
                <label>Ward (optional)</label>
                <select value={form.ward_id} onChange={update("ward_id")}>
                  <option value="">-- Select --</option>
                  {wards.map((w) => (
                    <option key={w.id} value={w.id}>#{w.ward_number}</option>
                  ))}
                </select>
              </div>
            </div>
            <button className="btn" style={{ width: "100%", justifyContent: "center", marginTop: 4 }} disabled={loading}>
              {loading ? "Creating account..." : <>Register <ArrowRight size={16} /></>}
            </button>
          </form>

          <div className="auth-switch">
            Already have an account? <Link to="/login">Sign in</Link>
          </div>
        </div>
      </div>
    </div>
  );
}
