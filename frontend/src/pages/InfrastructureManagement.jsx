import React, { useEffect, useState } from "react";
import { getInfrastructure, createInfrastructure, deleteInfrastructure } from "../api/api";
import LocationPicker from "../components/LocationPicker";

const CATEGORIES = ["road", "water", "electricity", "sewage", "streetlight", "park", "drainage"];
const CONDITIONS = ["good", "fair", "poor", "critical"];

export default function InfrastructureManagement() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    name: "", category: "road", condition: "good", age_years: 0, lat: null, lng: null,
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const load = () => {
    setLoading(true);
    getInfrastructure({}).then((res) => setItems(res.data)).finally(() => setLoading(false));
  };

  useEffect(load, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    setError("");
    if (!form.lat || !form.lng) {
      setError("Please click on the map to select a location.");
      return;
    }
    setBusy(true);
    try {
      await createInfrastructure(form);
      setShowForm(false);
      setForm({ name: "", category: "road", condition: "good", age_years: 0, lat: null, lng: null });
      load();
    } catch (err) {
      setError(err.response?.data?.detail || "Failed to create asset.");
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Remove this infrastructure asset?")) return;
    await deleteInfrastructure(id);
    load();
  };

  return (
    <div>
      <div className="page-title">Infrastructure Management</div>
      <div className="page-subtitle">Manage municipal roads, utilities, and public assets.</div>

      <div className="filter-bar">
        <button className="btn" onClick={() => setShowForm(!showForm)}>
          {showForm ? "Cancel" : "+ Add Infrastructure Asset"}
        </button>
      </div>

      {showForm && (
        <div className="card">
          {error && <div className="auth-error">{error}</div>}
          <form onSubmit={handleCreate}>
            <div className="grid grid-2">
              <div className="form-group">
                <label>Name</label>
                <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
              </div>
              <div className="form-group">
                <label>Category</label>
                <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                  {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              <div className="form-group">
                <label>Condition</label>
                <select value={form.condition} onChange={(e) => setForm({ ...form, condition: e.target.value })}>
                  {CONDITIONS.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              <div className="form-group">
                <label>Age (years)</label>
                <input type="number" min={0} value={form.age_years} onChange={(e) => setForm({ ...form, age_years: Number(e.target.value) })} />
              </div>
            </div>
            <div className="form-group">
              <label>Location (click on map)</label>
              <LocationPicker lat={form.lat} lng={form.lng} onChange={(la, ln) => setForm({ ...form, lat: la, lng: ln })} />
            </div>
            <button className="btn" disabled={busy}>{busy ? "Saving..." : "Save Asset"}</button>
          </form>
        </div>
      )}

      <div className="card">
        {loading ? (
          <div className="loading">Loading...</div>
        ) : (
          <table>
            <thead>
              <tr><th>Name</th><th>Category</th><th>Condition</th><th>Age</th><th></th></tr>
            </thead>
            <tbody>
              {items.map((i) => (
                <tr key={i.id}>
                  <td>{i.name}</td>
                  <td>{i.category}</td>
                  <td style={{ textTransform: "capitalize" }}>{i.condition}</td>
                  <td>{i.age_years} yrs</td>
                  <td><button className="btn btn-sm btn-secondary" onClick={() => handleDelete(i.id)}>Remove</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
