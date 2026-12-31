"""Geo helper functions used to convert between PostGIS geometry, WKT and
plain lat/lng, and to compute spatial statistics (haversine distance, nearby
counts) without requiring a live PostGIS connection for pure-python callers
such as the ML pipeline.
"""
import math
from typing import Tuple, List
from geoalchemy2.shape import to_shape, from_shape
from shapely.geometry import Point, mapping


def point_to_wkt(lat: float, lng: float) -> str:
    return f"SRID=4326;POINT({lng} {lat})"


def make_point(lat: float, lng: float):
    return from_shape(Point(lng, lat), srid=4326)


def geom_to_latlng(geom) -> Tuple[float, float]:
    shp = to_shape(geom)
    return shp.y, shp.x  # lat, lng


def geom_to_geojson(geom):
    if geom is None:
        return None
    return mapping(to_shape(geom))


def haversine_km(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    """Great-circle distance in kilometers."""
    r = 6371.0
    phi1, phi2 = math.radians(lat1), math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dlambda = math.radians(lng2 - lng1)
    a = (
        math.sin(dphi / 2) ** 2
        + math.cos(phi1) * math.cos(phi2) * math.sin(dlambda / 2) ** 2
    )
    return 2 * r * math.asin(math.sqrt(a))


def count_within_radius(
    target_lat: float,
    target_lng: float,
    points: List[Tuple[float, float]],
    radius_km: float = 0.5,
) -> int:
    return sum(
        1
        for (lat, lng) in points
        if haversine_km(target_lat, target_lng, lat, lng) <= radius_km
    )
