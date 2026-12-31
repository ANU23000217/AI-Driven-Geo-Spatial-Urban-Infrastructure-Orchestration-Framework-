import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { CheckCircle2 } from "lucide-react";
import { submitComplaint } from "../api/api";
import LocationPicker from "../components/LocationPicker";
import ImageUpload from "../components/ImageUpload";

export default function SubmitComplaint() {
  const navigate = useNavigate();
  const [description, setDescription] = useState("");
  const [imageUrl, setImageUrl] = useState(null);
  const [lat, setLat] = useState(null);
  const [lng, setLng] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (!lat || !lng) {
      setError("Please click on the map to select the complaint location.");
      return;
    }
    setLoading(true);
    try {
      const res = await submitComplaint({
        description,
        image_url: imageUrl || null,
        lat,
        lng,
      });
      setResult(res.data);
    } catch (err) {
      setError(err.response?.data?.detail || "Failed to submit complaint.");
    } finally {
      setLoading(false);
    }
  };

  if (result) {
    return (
      <div>
        <div className="page-title">
          <CheckCircle2 size={22} color="#10b981" style={{ verticalAlign: "-4px", marginRight: 8 }} />
          Complaint Submitted
        </div>
        <div className="page-subtitle">
          Your complaint has been automatically classified and prioritized by the AI pipeline.
        </div>
        <div className="card">
          <p><strong>Complaint ID:</strong> #{result.id}</p>
          <p><strong>AI-Predicted Category:</strong> {result.category} (confidence {(result.classification_confidence * 100).toFixed(1)}%)</p>
          <p><strong>Severity:</strong> {result.severity}</p>
          <p><strong>Predicted Risk Score:</strong> {result.risk_score}</p>
          <p><strong>Priority Score:</strong> {result.priority_score} ({result.priority_level})</p>
          <p><strong>Assigned Department:</strong> {result.department}</p>
          <div style={{ marginTop: 16, display: "flex", gap: 10 }}>
            <button className="btn" onClick={() => navigate(`/complaints/${result.id}`)}>
              View Full Details
            </button>
            <button className="btn btn-secondary" onClick={() => {
              setResult(null); setDescription(""); setImageUrl(null); setLat(null); setLng(null);
            }}>
              Submit Another
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="page-title">Submit a Complaint</div>
      <div className="page-subtitle">
        Describe the issue, add a photo link (optional), and mark the exact location on the map.
      </div>

      <div className="card">
        {error && <div className="auth-error">{error}</div>}
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label>Description</label>
            <textarea
              placeholder="e.g. Large pothole near the main bus stand causing traffic issues"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              required
              minLength={10}
            />
          </div>
          <div className="form-group">
            <label>Photo or Document (optional)</label>
            <ImageUpload onUploaded={setImageUrl} />
          </div>
          <div className="form-group">
            <label>Location (click on the map to pin the issue)</label>
            <LocationPicker lat={lat} lng={lng} onChange={(la, ln) => { setLat(la); setLng(ln); }} />
            {lat && (
              <div style={{ fontSize: 12, color: "#64757c", marginTop: 6 }}>
                Selected: {lat.toFixed(5)}, {lng.toFixed(5)}
              </div>
            )}
          </div>
          <button className="btn" disabled={loading}>
            {loading ? "Submitting & Classifying..." : "Submit Complaint"}
          </button>
        </form>
      </div>
    </div>
  );
}
