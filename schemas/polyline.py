"""Google Encoded Polyline Algorithm Format (1e5 precision) codec."""

from __future__ import annotations


def _encode_signed_value(value: int) -> str:
    val = ~(value << 1) if value < 0 else (value << 1)
    chunks: list[str] = []
    while val >= 0x20:
        chunks.append(chr((0x20 | (val & 0x1F)) + 63))
        val >>= 5
    chunks.append(chr(val + 63))
    return "".join(chunks)


def encode_polyline5(coords: list[tuple[float, float]]) -> str:
    """Encode a list of (lat, lon) coordinates using Google polyline5 (1e5)."""
    if not coords:
        return ""
    out: list[str] = []
    prev_lat = 0
    prev_lon = 0
    for lat, lon in coords:
        lat_e5 = int(round(lat * 1e5))
        lon_e5 = int(round(lon * 1e5))
        out.append(_encode_signed_value(lat_e5 - prev_lat))
        out.append(_encode_signed_value(lon_e5 - prev_lon))
        prev_lat = lat_e5
        prev_lon = lon_e5
    return "".join(out)


def decode_polyline5(encoded: str) -> list[tuple[float, float]]:
    """Decode a Google polyline5 string (1e5) into (lat, lon) pairs."""
    coords: list[tuple[float, float]] = []
    idx = 0
    length = len(encoded)
    lat = 0
    lon = 0

    while idx < length:
        for is_lon in (False, True):
            shift = 0
            result = 0
            while True:
                if idx >= length:
                    raise ValueError("Truncated polyline5 string")
                b = ord(encoded[idx]) - 63
                idx += 1
                result |= (b & 0x1F) << shift
                shift += 5
                if b < 0x20:
                    break
            delta = ~(result >> 1) if (result & 1) else (result >> 1)
            if is_lon:
                lon += delta
            else:
                lat += delta
        coords.append((lat / 1e5, lon / 1e5))

    return coords
