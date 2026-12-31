import React, { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import {
  getComplaint, getComplaintRecommendations, updateComplaintStatus,
  submitFeedback, reclassifyComplaint, resolveFileUrl,
} from "../api/api";
import { FileText } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { PriorityBadge, StatusBadge } from "../components/StatCard";

const FACTOR_LABELS = {
  risk: "Predicted Risk",
  severity: "Severity",
  demand: "Nearby Demand",
  location_criticality: "Location Criticality",
  spatial_impact: "Hotspot Proximity",
  time_pending: "Time Pending",
};

export default function ComplaintDetails() {
  const { id } = useParams();
  const { user } = useAuth();
  const [complaint, setComplaint] = useState(null);
  const [recommendation, setRecommendation] = useState(null);
  const [loading, setLoading] = useState(true);
  const [feedbackForm, setFeedbackForm] = useState({ rating: 5, satisfied: true, comments: "" });
  const [feedbackSent, setFeedbackSent] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = () => {
    setLoading(true);
    Promise.all([getComplaint(id), getComplaintRecommendations(id)])
      .then(([c, r]) => {
        setComplaint(c.data);
        setRecommendation(r.data[0] || null);
      })
      .finally(() => setLoading(false));
  };

  useEffect(load, [id]);

  const isStaff = user && ["admin", "authority"].includes(user.role);

  const handleStatusChange = async (status) => {
    setBusy(true);
    try {
      await updateComplaintStatus(id, status);
      load();
    } finally {
      setBusy(false);
    }
  };

  const handleReclassify = async () => {
    setBusy(true);
    try {
      await reclassifyComplaint(id);
      load();
    } finally {
      setBusy(false);
    }
  };

  const handleFeedback = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await submitFeedback({ complaint_id: Number(id), ...feedbackForm });
      setFeedbackSent(true);
      load();
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <div className="loading">Loading...</div>;
  if (!complaint) return <div className="empty-state">Complaint not found.</div>;

  const contributions = recommendation?.explanation?.feature_contributions || {};
  const maxContribution = Math.max(1, ...Object.values(contributions));

  return (
    <div>
      <div className="page-title">Complaint #{complaint.id}</div>
      <div className="page-subtitle">{complaint.description}</div>

      <div className="grid grid-2">
        <div className="card">
          <h3 style={{ marginTop: 0 }}>Overview</h3>
          <p><strong>Category:</strong> {complaint.category || "Pending classification"}</p>
          <p><strong>Classification Model:</strong> {complaint.classification_model} (confidence {(complaint.classification_confidence * 100 || 0).toFixed(1)}%)</p>
          <p><strong>Priority:</strong> <PriorityBadge level={complaint.priority_level} /> — {complaint.priority_score}/100</p>
          <p><strong>Status:</strong> <StatusBadge status={complaint.status} /></p>
          <p><strong>Department:</strong> {complaint.department}</p>
          <p><strong>Submitted:</strong> {new Date(complaint.created_at).toLocaleString()}</p>
          {complaint.image_url && (
            /\.pdf($|\?)/i.test(complaint.image_url) ? (
              <a
                href={resolveFileUrl(complaint.image_url)}
                target="_blank"
                rel="noreferrer"
                className="btn btn-sm btn-secondary"
                style={{ marginTop: 10 }}
              >
                <FileText size={14} /> View attached PDF
              </a>
            ) : (
              <img
                src={resolveFileUrl(complaint.image_url)}
                alt="complaint attachment"
                style={{ maxWidth: "100%", borderRadius: 10, marginTop: 10, border: "1px solid #e2e8f0" }}
              />
            )
          )}

          {isStaff && (
            <div style={{ marginTop: 16, paddingTop: 14, borderTop: "1px solid #e1e6ea" }}>
              <h4 style={{ margin: "0 0 10px" }}>Staff Actions</h4>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <button className="btn btn-sm" disabled={busy} onClick={() => handleStatusChange("assigned")}>Assign</button>
                <button className="btn btn-sm" disabled={busy} onClick={() => handleStatusChange("in_progress")}>Mark In Progress</button>
                <button className="btn btn-sm btn-accent" disabled={busy} onClick={() => handleStatusChange("resolved")}>Mark Resolved</button>
                <button className="btn btn-sm btn-secondary" disabled={busy} onClick={() => handleStatusChange("closed")}>Close</button>
                <button className="btn btn-sm btn-secondary" disabled={busy} onClick={handleReclassify}>Re-run AI Pipeline</button>
              </div>
            </div>
          )}
        </div>

        <div className="card">
          <h3 style={{ marginTop: 0 }}>Priority Score Breakdown</h3>
          <div style={{ marginBottom: 12, fontSize: 13, color: "#64757c" }}>
            Priority = 30% Risk + 20% Severity + 15% Demand + 15% Location Criticality + 10% Spatial Impact + 10% Time Pending
          </div>
          {Object.keys(contributions).length === 0 ? (
            <div className="empty-state">No explanation available yet.</div>
          ) : (
            Object.entries(contributions).map(([key, val]) => (
              <div className="contribution-bar-row" key={key}>
                <div style={{ width: 150 }}>{FACTOR_LABELS[key] || key}</div>
                <div className="contribution-bar-track">
                  <div className="contribution-bar-fill" style={{ width: `${(val / maxContribution) * 100}%` }} />
                </div>
                <div style={{ width: 40, textAlign: "right" }}>{val}</div>
              </div>
            ))
          )}

          {recommendation && (
            <div className="explain-box" style={{ marginTop: 14 }}>
              <strong>Explainable AI Recommendation:</strong>
              <p style={{ margin: "6px 0" }}>{recommendation.explanation?.text}</p>
              <p style={{ margin: "6px 0" }}>
                <strong>Recommended Action:</strong> {recommendation.recommended_action}
              </p>
              <p style={{ margin: 0 }}>
                <strong>Recommended Department:</strong> {recommendation.recommended_department}
                {" "}(confidence {(recommendation.confidence * 100).toFixed(0)}%)
              </p>
            </div>
          )}
        </div>
      </div>

      {user?.role === "citizen" && ["resolved", "closed"].includes(complaint.status) && (
        <div className="card">
          <h3 style={{ marginTop: 0 }}>Citizen Feedback</h3>
          {feedbackSent ? (
            <div className="empty-state">Thank you — your feedback has been recorded.</div>
          ) : (
            <form onSubmit={handleFeedback}>
              <div className="form-group">
                <label>Rating (1-5)</label>
                <input
                  type="number" min={1} max={5}
                  value={feedbackForm.rating}
                  onChange={(e) => setFeedbackForm({ ...feedbackForm, rating: Number(e.target.value) })}
                />
              </div>
              <div className="form-group">
                <label>Are you satisfied with the resolution?</label>
                <select
                  value={feedbackForm.satisfied ? "yes" : "no"}
                  onChange={(e) => setFeedbackForm({ ...feedbackForm, satisfied: e.target.value === "yes" })}
                >
                  <option value="yes">Yes</option>
                  <option value="no">No — please reopen this complaint</option>
                </select>
              </div>
              <div className="form-group">
                <label>Comments</label>
                <textarea
                  value={feedbackForm.comments}
                  onChange={(e) => setFeedbackForm({ ...feedbackForm, comments: e.target.value })}
                />
              </div>
              <button className="btn" disabled={busy}>{busy ? "Submitting..." : "Submit Feedback"}</button>
            </form>
          )}
        </div>
      )}
    </div>
  );
}
