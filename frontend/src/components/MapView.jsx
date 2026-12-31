import React, { useState } from "react";
import {
  MapContainer,
  TileLayer,
  CircleMarker,
  Popup,
  Polygon,
  LayersControl,
  Tooltip,
} from "react-leaflet";

const PRIORITY_COLORS = {
  Critical: "#d64545",
  High: "#e08a2e",
  Medium: "#d6b93b",
  Low: "#4c9a5b",
};

const RISK_COLORS = {
  High: "#d64545",
  Medium: "#e08a2e",
  Low: "#4c9a5b",
};

const INFRA_COLOR = "#3f6fa8";

function polygonLatLngs(geojson) {
  if (!geojson) return [];
  try {
    if (geojson.type === "Polygon") {
      return geojson.coordinates[0].map(([lng, lat]) => [lat, lng]);
    }
    if (geojson.type === "MultiPolygon") {
      return geojson.coordinates[0][0].map(([lng, lat]) => [lat, lng]);
    }
  } catch (e) {
    return [];
  }
  return [];
}

export default function MapView({
  complaints = [],
  hotspots = [],
  infrastructure = [],
  center = [13.0827, 80.2707],
  zoom = 12,
  height = 520,
  onComplaintClick,
}) {
  return (
    <div className="map-container" style={{ height }}>
      <MapContainer center={center} zoom={zoom} style={{ height: "100%", width: "100%" }}>
        <LayersControl position="topright">
          <LayersControl.BaseLayer checked name="Street Map">
            <TileLayer
              attribution='&copy; OpenStreetMap contributors'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
          </LayersControl.BaseLayer>

          <LayersControl.Overlay checked name={`Complaints (${complaints.length})`}>
            <>
              {complaints.map((c) => (
                <CircleMarker
                  key={`c-${c.id}`}
                  center={[c.lat, c.lng]}
                  radius={7}
                  pathOptions={{
                    color: PRIORITY_COLORS[c.priority_level] || "#888",
                    fillColor: PRIORITY_COLORS[c.priority_level] || "#888",
                    fillOpacity: 0.85,
                    weight: 1,
                  }}
                  eventHandlers={{
                    click: () => onComplaintClick && onComplaintClick(c),
                  }}
                >
                  <Popup>
                    <strong>{c.category || "Uncategorized"}</strong>
                    <br />
                    {c.description?.slice(0, 90)}
                    <br />
                    Priority: <b>{c.priority_level}</b> ({c.priority_score})
                    <br />
                    Status: {c.status}
                  </Popup>
                </CircleMarker>
              ))}
            </>
          </LayersControl.Overlay>

          <LayersControl.Overlay checked name={`Hotspots (${hotspots.length})`}>
            <>
              {hotspots.map((h) => {
                const latlngs = polygonLatLngs(h.boundary_geojson);
                if (!latlngs.length) return null;
                return (
                  <Polygon
                    key={`h-${h.id}`}
                    positions={latlngs}
                    pathOptions={{
                      color: RISK_COLORS[h.risk_level] || "#888",
                      fillColor: RISK_COLORS[h.risk_level] || "#888",
                      fillOpacity: 0.2,
                      weight: 2,
                      dashArray: "4",
                    }}
                  >
                    <Tooltip sticky>
                      Hotspot #{h.cluster_label} - {h.category} <br />
                      {h.complaint_count} complaints - {h.risk_level} risk
                    </Tooltip>
                  </Polygon>
                );
              })}
            </>
          </LayersControl.Overlay>

          <LayersControl.Overlay name={`Infrastructure (${infrastructure.length})`}>
            <>
              {infrastructure.map((i) => (
                <CircleMarker
                  key={`i-${i.id}`}
                  center={[i.lat, i.lng]}
                  radius={5}
                  pathOptions={{
                    color: INFRA_COLOR,
                    fillColor: INFRA_COLOR,
                    fillOpacity: 0.7,
                    weight: 1,
                  }}
                >
                  <Popup>
                    <strong>{i.name}</strong>
                    <br />
                    Category: {i.category}
                    <br />
                    Condition: {i.condition}
                  </Popup>
                </CircleMarker>
              ))}
            </>
          </LayersControl.Overlay>
        </LayersControl>
      </MapContainer>
    </div>
  );
}

export function MapLegend() {
  return (
    <div className="map-legend">
      <span><span className="dot" style={{ background: "#d64545" }} /> Critical / High risk</span>
      <span><span className="dot" style={{ background: "#e08a2e" }} /> High / Medium risk</span>
      <span><span className="dot" style={{ background: "#d6b93b" }} /> Medium</span>
      <span><span className="dot" style={{ background: "#4c9a5b" }} /> Low</span>
      <span><span className="dot" style={{ background: "#3f6fa8" }} /> Infrastructure</span>
    </div>
  );
}
