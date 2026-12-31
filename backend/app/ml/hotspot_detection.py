"""DBSCAN-based geo-spatial hotspot detection.

Runs DBSCAN over complaint lat/lng (converted to radians, using the
haversine metric so eps is interpretable in kilometers) and derives a
convex-hull boundary + risk level per cluster using GeoPandas/Shapely.
"""
import numpy as np
import pandas as pd
from sklearn.cluster import DBSCAN
from shapely.geometry import MultiPoint, Point
import geopandas as gpd

EARTH_RADIUS_KM = 6371.0088


def detect_hotspots(
    complaints_df: pd.DataFrame,
    eps_km: float = 0.35,
    min_samples: int = 4,
) -> pd.DataFrame:
    """
    complaints_df must have columns: id, lat, lng, category, priority_score
    Returns a DataFrame of hotspot rows, one per non-noise cluster:
        cluster_label, category, complaint_count, centroid_lat, centroid_lng,
        boundary_wkt, risk_level, avg_priority, member_ids
    """
    if complaints_df.empty:
        return pd.DataFrame(columns=[
            "cluster_label", "category", "complaint_count", "centroid_lat",
            "centroid_lng", "boundary_wkt", "risk_level", "avg_priority", "member_ids",
        ])

    coords = np.radians(complaints_df[["lat", "lng"]].to_numpy())
    eps_rad = eps_km / EARTH_RADIUS_KM

    db = DBSCAN(eps=eps_rad, min_samples=min_samples, metric="haversine")
    labels = db.fit_predict(coords)
    complaints_df = complaints_df.copy()
    complaints_df["cluster_label"] = labels

    results = []
    for label in sorted(set(labels)):
        if label == -1:
            continue  # noise, not a hotspot
        cluster = complaints_df[complaints_df["cluster_label"] == label]

        centroid_lat = cluster["lat"].mean()
        centroid_lng = cluster["lng"].mean()

        points = [Point(lng, lat) for lat, lng in zip(cluster["lat"], cluster["lng"])]
        if len(points) >= 3:
            hull = MultiPoint(points).convex_hull
        else:
            # buffer a small polygon around the point(s) if not enough for a hull
            hull = MultiPoint(points).buffer(0.001)
        boundary_wkt = hull.wkt

        avg_priority = cluster["priority_score"].mean() if "priority_score" in cluster else 0
        count = len(cluster)

        if avg_priority >= 70 or count >= 10:
            risk_level = "High"
        elif avg_priority >= 45 or count >= 6:
            risk_level = "Medium"
        else:
            risk_level = "Low"

        top_category = cluster["category"].mode().iloc[0] if "category" in cluster and not cluster["category"].mode().empty else None

        results.append({
            "cluster_label": int(label),
            "category": top_category,
            "complaint_count": int(count),
            "centroid_lat": float(centroid_lat),
            "centroid_lng": float(centroid_lng),
            "boundary_wkt": boundary_wkt,
            "risk_level": risk_level,
            "avg_priority": round(float(avg_priority), 2),
            "member_ids": cluster["id"].tolist(),
        })

    return pd.DataFrame(results)


def spatial_impact_score(lat: float, lng: float, hotspots_df: pd.DataFrame, max_km: float = 1.0) -> float:
    """0-100 score: higher if the point is inside/near a high-risk hotspot."""
    if hotspots_df is None or hotspots_df.empty:
        return 0.0

    gdf = gpd.GeoDataFrame(
        hotspots_df,
        geometry=gpd.GeoSeries.from_wkt(hotspots_df["boundary_wkt"]),
        crs="EPSG:4326",
    )
    point = Point(lng, lat)

    best_score = 0.0
    risk_weight = {"High": 100.0, "Medium": 65.0, "Low": 30.0}
    for _, row in gdf.iterrows():
        poly = row.geometry
        weight = risk_weight.get(row["risk_level"], 30.0)
        if poly.contains(point):
            best_score = max(best_score, weight)
        else:
            dist_km = point.distance(poly) * 111.0  # rough degrees->km
            if dist_km <= max_km:
                decayed = weight * (1 - dist_km / max_km)
                best_score = max(best_score, decayed)
    return round(best_score, 2)
