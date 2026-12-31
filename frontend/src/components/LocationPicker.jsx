import React, { useEffect, useRef, useState } from "react";
import { MapContainer, TileLayer, Marker, useMap, useMapEvents } from "react-leaflet";
import L from "leaflet";
import { Search, X, Loader2, MapPin } from "lucide-react";
import markerIcon from "leaflet/dist/images/marker-icon.png";
import markerIcon2x from "leaflet/dist/images/marker-icon-2x.png";
import markerShadow from "leaflet/dist/images/marker-shadow.png";

const defaultIcon = L.icon({
  iconUrl: markerIcon,
  iconRetinaUrl: markerIcon2x,
  shadowUrl: markerShadow,
  iconSize: [25, 41],
  iconAnchor: [12, 41],
});

function ClickHandler({ onPick }) {
  useMapEvents({
    click(e) {
      onPick(e.latlng.lat, e.latlng.lng);
    },
  });
  return null;
}

// Imperatively re-centers the map whenever `flyTo` changes (e.g. after
// picking a search result), without remounting the MapContainer.
function FlyToController({ flyTo }) {
  const map = useMap();
  useEffect(() => {
    if (flyTo) {
      map.flyTo([flyTo.lat, flyTo.lng], flyTo.zoom || 16, { duration: 0.9 });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flyTo]);
  return null;
}

/**
 * Forward-geocoding search bar using OpenStreetMap's free Nominatim API
 * (https://nominatim.org/release-docs/latest/api/Search/). No API key is
 * required for light/demo usage. For a production deployment with higher
 * query volume, replace the fetch URL below with a paid geocoding provider
 * (e.g. Mapbox, Google Places, LocationIQ) that offers a usage-policy SLA.
 */
function useGeocodeSearch() {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const debounceRef = useRef(null);

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (!query || query.trim().length < 3) {
      setResults([]);
      return;
    }
    debounceRef.current = setTimeout(async () => {
      setLoading(true);
      try {
        const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit=6&q=${encodeURIComponent(query)}`;
        const res = await fetch(url, { headers: { Accept: "application/json" } });
        const data = await res.json();
        setResults(data || []);
      } catch (e) {
        setResults([]);
      } finally {
        setLoading(false);
      }
    }, 450);
    return () => clearTimeout(debounceRef.current);
  }, [query]);

  return { query, setQuery, results, setResults, loading };
}

export default function LocationPicker({ lat, lng, onChange, center = [13.0827, 80.2707] }) {
  const { query, setQuery, results, setResults, loading } = useGeocodeSearch();
  const [flyTo, setFlyTo] = useState(null);
  const [focused, setFocused] = useState(false);

  const handleSelectResult = (r) => {
    const rLat = parseFloat(r.lat);
    const rLng = parseFloat(r.lon);
    onChange(rLat, rLng);
    setFlyTo({ lat: rLat, lng: rLng, zoom: 17 });
    setQuery(r.display_name);
    setResults([]);
    setFocused(false);
  };

  const handleClear = () => {
    setQuery("");
    setResults([]);
  };

  return (
    <div className="map-container" style={{ height: 340 }}>
      <div className="map-search-bar">
        <div className="map-search-input-wrap">
          <Search size={16} color="#64748b" />
          <input
            placeholder="Search for a street, landmark, or area..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onFocus={() => setFocused(true)}
          />
          {loading && <Loader2 size={15} className="spin" color="#2563eb" />}
          {query && !loading && (
            <X size={15} color="#94a3b8" style={{ cursor: "pointer" }} onClick={handleClear} />
          )}
        </div>
        {focused && results.length > 0 && (
          <div className="map-search-results">
            {results.map((r) => (
              <div
                key={r.place_id}
                className="map-search-result-item"
                onClick={() => handleSelectResult(r)}
              >
                <MapPin size={13} style={{ marginRight: 6, verticalAlign: "-2px", color: "#2563eb" }} />
                {r.display_name}
              </div>
            ))}
            <div className="map-search-hint">Or click anywhere on the map to pin the exact spot.</div>
          </div>
        )}
      </div>

      <MapContainer center={lat ? [lat, lng] : center} zoom={13} style={{ height: "100%", width: "100%" }}>
        <TileLayer
          attribution='&copy; OpenStreetMap contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <ClickHandler onPick={(la, ln) => { onChange(la, ln); setFocused(false); }} />
        <FlyToController flyTo={flyTo} />
        {lat && lng && <Marker position={[lat, lng]} icon={defaultIcon} />}
      </MapContainer>
    </div>
  );
}
