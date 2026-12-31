import axios from "axios";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:8000";

const api = axios.create({
  baseURL: API_BASE_URL,
});

// Uploaded complaint attachments are returned as relative paths
// (e.g. "/uploads/abc123.jpg") since they're served as static files by the
// backend. This resolves them to a full URL the <img>/<a> tag can load.
export const resolveFileUrl = (url) => {
  if (!url) return null;
  if (/^https?:\/\//i.test(url)) return url; // already absolute (legacy pasted links)
  return `${API_BASE_URL}${url}`;
};

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("access_token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response && err.response.status === 401) {
      localStorage.removeItem("access_token");
      localStorage.removeItem("user");
      if (!window.location.pathname.includes("/login")) {
        window.location.href = "/login";
      }
    }
    return Promise.reject(err);
  }
);

// ---------------- Auth ----------------
export const registerUser = (payload) => api.post("/api/auth/register", payload);
export const loginUser = (payload) => api.post("/api/auth/login", payload);
export const getMe = () => api.get("/api/auth/me");

// ---------------- Wards ----------------
export const getWards = () => api.get("/api/wards");
export const getWardGeojson = (id) => api.get(`/api/wards/${id}/geojson`);
export const createWard = (payload) => api.post("/api/wards", payload);

// ---------------- Infrastructure ----------------
export const getInfrastructure = (params) => api.get("/api/infrastructure", { params });
export const createInfrastructure = (payload) => api.post("/api/infrastructure", payload);
export const deleteInfrastructure = (id) => api.delete(`/api/infrastructure/${id}`);

// ---------------- Uploads ----------------
export const uploadFile = (file) => {
  const formData = new FormData();
  formData.append("file", file);
  return api.post("/api/uploads", formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
};

// ---------------- Complaints ----------------
export const submitComplaint = (payload) => api.post("/api/complaints", payload);
export const getComplaints = (params) => api.get("/api/complaints", { params });
export const getComplaint = (id) => api.get(`/api/complaints/${id}`);
export const reclassifyComplaint = (id) => api.post(`/api/complaints/${id}/reclassify`);
export const updateComplaintStatus = (id, status) =>
  api.patch(`/api/complaints/${id}/status`, { status });
export const getComplaintRecommendations = (id) =>
  api.get(`/api/complaints/${id}/recommendations`);

// ---------------- Classification / Risk (standalone testing) ----------------
export const classifyText = (text) => api.post("/api/classification/predict", { text });
export const predictRisk = (payload) => api.post("/api/risk/predict", payload);

// ---------------- Hotspots ----------------
export const getHotspots = () => api.get("/api/hotspots");
export const detectHotspots = (eps_km = 0.35, min_samples = 4) =>
  api.post("/api/hotspots/detect", null, { params: { eps_km, min_samples } });

// ---------------- Priority ----------------
export const getPriorityQueue = () => api.get("/api/priority/queue");
export const recomputeAllPriorities = () => api.post("/api/priority/recompute-all");

// ---------------- Recommendations ----------------
export const getRecommendations = (limit = 50) =>
  api.get("/api/recommendations", { params: { limit } });

// ---------------- Spatial ----------------
export const getNearbyComplaints = (lat, lng, radius_km = 1.0) =>
  api.get("/api/spatial/nearby-complaints", { params: { lat, lng, radius_km } });
export const getNearbyInfrastructure = (lat, lng, radius_km = 1.0) =>
  api.get("/api/spatial/nearby-infrastructure", { params: { lat, lng, radius_km } });
export const getWardAnalysis = () => api.get("/api/spatial/ward-analysis");

// ---------------- Feedback ----------------
export const submitFeedback = (payload) => api.post("/api/feedback", payload);
export const getFeedbackForComplaint = (id) => api.get(`/api/feedback/complaint/${id}`);

// ---------------- Analytics ----------------
export const getKpis = () => api.get("/api/analytics/kpis");
export const getTrends = () => api.get("/api/analytics/trends");
export const getRiskZones = () => api.get("/api/analytics/risk-zones");

// ---------------- Training ----------------
export const runTraining = (n_samples = 220) =>
  api.post("/api/training/run", null, { params: { n_samples } });
export const getTrainingStatus = () => api.get("/api/training/status");

export default api;
