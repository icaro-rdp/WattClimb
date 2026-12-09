"""Base-coordinate 0.5° × 0.5° spatial grid helpers and great-circle distance."""

from __future__ import annotations

import math
import re

CELL_SIZE_DEG: float = 0.5
EARTH_RADIUS_KM: float = 6371.0088
_CELL_KEY_RE = re.compile(r"^(-?[0-9]+)_(-?[0-9]+)$")


def _validate_lat_lon(lat: float, lon: float) -> None:
    if not (math.isfinite(lat) and -90.0 <= lat <= 90.0):
        raise ValueError(f"Latitude out of [-90, 90] range: {lat!r}")
    if not (math.isfinite(lon) and -180.0 <= lon <= 180.0):
        raise ValueError(f"Longitude out of [-180, 180] range: {lon!r}")


def _validate_cell_indices(lat_idx: int, lon_idx: int) -> None:
    if not (-180 <= lat_idx <= 179):
        raise ValueError(f"latIdx out of [-180, 179] range: {lat_idx}")
    if not (-360 <= lon_idx <= 359):
        raise ValueError(f"lonIdx out of [-360, 359] range: {lon_idx}")


def assign_cell(lat: float, lon: float) -> tuple[int, int]:
    """Assign a (lat, lon) coordinate to its unique 0.5° × 0.5° cell indices.

    Cells cover half-open intervals [latIdx * 0.5, (latIdx + 1) * 0.5) ×
    [lonIdx * 0.5, (lonIdx + 1) * 0.5), with exact +90.0°/+180.0° endpoints
    clamped into the top cell index (179 and 359 respectively).
    """
    _validate_lat_lon(lat, lon)
    lat_idx = min(179, math.floor(lat / CELL_SIZE_DEG))
    lon_idx = min(359, math.floor(lon / CELL_SIZE_DEG))
    return lat_idx, lon_idx


def cell_key(lat_idx: int, lon_idx: int) -> str:
    """Format canonical cell key '{latIdx}_{lonIdx}'."""
    _validate_cell_indices(lat_idx, lon_idx)
    return f"{lat_idx}_{lon_idx}"


def parse_cell_key(key: str) -> tuple[int, int]:
    """Parse canonical cell key '{latIdx}_{lonIdx}' back into integer indices."""
    match = _CELL_KEY_RE.match(key)
    if not match:
        raise ValueError(f"Invalid cell key: {key!r}")
    lat_idx = int(match.group(1))
    lon_idx = int(match.group(2))
    _validate_cell_indices(lat_idx, lon_idx)
    return lat_idx, lon_idx


def cell_bounds(lat_idx: int, lon_idx: int) -> dict[str, float]:
    """Return exact geographic bounding box for a 0.5° × 0.5° cell."""
    _validate_cell_indices(lat_idx, lon_idx)
    return {
        "minLat": lat_idx * CELL_SIZE_DEG,
        "maxLat": (lat_idx + 1) * CELL_SIZE_DEG,
        "minLon": lon_idx * CELL_SIZE_DEG,
        "maxLon": (lon_idx + 1) * CELL_SIZE_DEG,
    }


def haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Compute great-circle distance in kilometers between two WGS84 points."""
    _validate_lat_lon(lat1, lon1)
    _validate_lat_lon(lat2, lon2)
    phi1 = math.radians(lat1)
    phi2 = math.radians(lat2)
    d_phi = math.radians(lat2 - lat1)
    d_lam = math.radians(lon2 - lon1)
    a = (
        math.sin(d_phi / 2.0) ** 2
        + math.cos(phi1) * math.cos(phi2) * math.sin(d_lam / 2.0) ** 2
    )
    return 2.0 * EARTH_RADIUS_KM * math.asin(min(1.0, math.sqrt(a)))
