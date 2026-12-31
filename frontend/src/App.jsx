import React from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext";
import ProtectedRoute from "./components/ProtectedRoute";
import Navbar from "./components/Navbar";

import Login from "./pages/Login";
import Register from "./pages/Register";
import CitizenDashboard from "./pages/CitizenDashboard";
import SubmitComplaint from "./pages/SubmitComplaint";
import MyComplaints from "./pages/MyComplaints";
import ComplaintDetails from "./pages/ComplaintDetails";
import AuthorityDashboard from "./pages/AuthorityDashboard";
import AdminDashboard from "./pages/AdminDashboard";
import GISDashboard from "./pages/GISDashboard";
import PriorityManagement from "./pages/PriorityManagement";
import HotspotRiskAnalysis from "./pages/HotspotRiskAnalysis";
import Analytics from "./pages/Analytics";
import InfrastructureManagement from "./pages/InfrastructureManagement";
import ModelPerformance from "./pages/ModelPerformance";

function Shell({ children }) {
  return (
    <div className="app-shell">
      <Navbar />
      <div className="main-content">{children}</div>
    </div>
  );
}

function HomeRedirect() {
  const { user, loading } = useAuth();
  if (loading) return <div className="loading">Loading...</div>;
  if (!user) return <Navigate to="/login" replace />;
  const homeByRole = { citizen: "/citizen", authority: "/authority", admin: "/admin" };
  return <Navigate to={homeByRole[user.role] || "/login"} replace />;
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />

          <Route path="/" element={<HomeRedirect />} />

          <Route path="/citizen" element={
            <ProtectedRoute roles={["citizen"]}><Shell><CitizenDashboard /></Shell></ProtectedRoute>
          } />
          <Route path="/citizen/submit" element={
            <ProtectedRoute roles={["citizen"]}><Shell><SubmitComplaint /></Shell></ProtectedRoute>
          } />
          <Route path="/citizen/complaints" element={
            <ProtectedRoute roles={["citizen"]}><Shell><MyComplaints /></Shell></ProtectedRoute>
          } />

          <Route path="/authority" element={
            <ProtectedRoute roles={["authority"]}><Shell><AuthorityDashboard /></Shell></ProtectedRoute>
          } />

          <Route path="/admin" element={
            <ProtectedRoute roles={["admin"]}><Shell><AdminDashboard /></Shell></ProtectedRoute>
          } />

          <Route path="/gis" element={
            <ProtectedRoute><Shell><GISDashboard /></Shell></ProtectedRoute>
          } />

          <Route path="/priority" element={
            <ProtectedRoute roles={["admin", "authority"]}><Shell><PriorityManagement /></Shell></ProtectedRoute>
          } />

          <Route path="/hotspots" element={
            <ProtectedRoute roles={["admin", "authority"]}><Shell><HotspotRiskAnalysis /></Shell></ProtectedRoute>
          } />

          <Route path="/analytics" element={
            <ProtectedRoute roles={["admin", "authority"]}><Shell><Analytics /></Shell></ProtectedRoute>
          } />

          <Route path="/infrastructure" element={
            <ProtectedRoute roles={["admin"]}><Shell><InfrastructureManagement /></Shell></ProtectedRoute>
          } />

          <Route path="/model-performance" element={
            <ProtectedRoute roles={["admin"]}><Shell><ModelPerformance /></Shell></ProtectedRoute>
          } />

          <Route path="/complaints/:id" element={
            <ProtectedRoute><Shell><ComplaintDetails /></Shell></ProtectedRoute>
          } />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
