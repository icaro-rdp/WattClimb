"""Deterministic builder for the committed WattClimb v1 test fixture dataset."""

from __future__ import annotations

import gzip
import io
import json
import sys
from collections import defaultdict
from pathlib import Path
from typing import Any

try:
    from schemas.grid import CELL_SIZE_DEG, assign_cell, cell_bounds, cell_key
    from schemas.polyline import encode_polyline5
    from schemas.profile import compute_profile_stats
except ImportError:
    from grid import CELL_SIZE_DEG, assign_cell, cell_bounds, cell_key
    from polyline import encode_polyline5
    from profile import compute_profile_stats

BUILD_ID = "fixture-v1"
STEP_M = 25
GENERATED_AT = "2026-12-09T00:00:00Z"
DEFAULT_OUTPUT_DIR = (
    Path(__file__).resolve().parent.parent / "fixtures" / "climb-data"
)

CRR_BY_SURFACE = {
    "paved": 0.0045,
    "cobbles": 0.0150,
    "gravel": 0.0100,
}

# Canonical Europe coverage bounds matching docs/spec/v1-spec.md (§1, §2)
EUROPE_COVERAGE = {
    "region": "Europe (v1 fixture)",
    "bounds": {
        "minLat": 27.6,
        "maxLat": 71.5,
        "minLon": -25.0,
        "maxLon": 45.0,
    },
    "boxes": [
        {
            "name": "Continental Europe & Alps",
            "minLat": 36.0,
            "maxLat": 55.5,
            "minLon": -9.5,
            "maxLon": 30.0,
        },
        {
            "name": "British Isles & Ireland",
            "minLat": 49.8,
            "maxLat": 60.9,
            "minLon": -10.6,
            "maxLon": 1.8,
        },
        {
            "name": "Nordics",
            "minLat": 55.3,
            "maxLat": 71.5,
            "minLon": 4.5,
            "maxLon": 31.5,
        },
        {
            "name": "Canary Islands & Atlantic",
            "minLat": 27.6,
            "maxLat": 39.5,
            "minLon": -18.5,
            "maxLon": -13.0,
        },
    ],
}


def _build_climb(
    *,
    climb_id: str,
    name: str,
    region: str,
    waypoints: list[tuple[float, float]],
    start_elev_m: float,
    surface: str,
    surface_inferred: bool,
    stages: list[tuple[int, float]],
    continuation: dict[str, Any] | None = None,
) -> dict[str, Any]:
    if len(waypoints) < 2:
        raise ValueError(f"Climb {climb_id} needs at least 2 waypoints")

    start_elev_cm = round(start_elev_m * 100)
    prev_cm = start_elev_cm
    exact_elev_m = float(start_elev_m)
    deltas_cm: list[int] = []

    for len_m, grade in stages:
        count = round(len_m / STEP_M)
        if count <= 0 or count * STEP_M != len_m:
            raise ValueError(
                f"Climb {climb_id}: stage length {len_m} must be a positive multiple of {STEP_M}"
            )
        for _ in range(count):
            exact_elev_m += STEP_M * grade
            next_cm = round(exact_elev_m * 100)
            deltas_cm.append(next_cm - prev_cm)
            prev_cm = next_cm

    stats = compute_profile_stats(STEP_M, start_elev_cm, deltas_cm)
    base_lat, base_lon = waypoints[0]
    summit_lat, summit_lon = waypoints[-1]

    climb: dict[str, Any] = {
        "id": climb_id,
        "name": name,
        "region": region,
        "baseLat": round(base_lat, 5),
        "baseLon": round(base_lon, 5),
        "summitLat": round(summit_lat, 5),
        "summitLon": round(summit_lon, 5),
        "lengthM": stats.length_m,
        "gainM": round(stats.gain_m, 2),
        "lossM": round(stats.loss_m, 2),
        "avgGrade": round(stats.avg_grade, 5),
        "maxElevM": round(stats.max_elev_m, 2),
        "surface": surface,
        "surfaceInferred": surface_inferred,
        "crr": CRR_BY_SURFACE[surface],
        "steepest100mGrade": round(stats.steepest_100m_grade, 5),
        "steepest1kmGrade": round(stats.steepest_1km_grade, 5),
        "polyline5": encode_polyline5(waypoints),
        "profile": {
            "stepM": STEP_M,
            "startElevCm": start_elev_cm,
            "elevDeltaCm": deltas_cm,
        },
    }
    if continuation is not None:
        climb["continuation"] = continuation
    return climb


def _fixture_climbs() -> list[dict[str, Any]]:
    return [
        # 1–6: #10 prototype benchmark climbs (Ghisallo split uniformly across Civenna gap)
        _build_climb(
            climb_id="it-lombardy-monte-cornizzolo-eupilio",
            name="Monte Cornizzolo (da Eupilio)",
            region="Lombardy · Triangolo Lariano",
            waypoints=[
                (45.8165, 9.2768),
                (45.8221, 9.2832),
                (45.8278, 9.2905),
                (45.8315, 9.2968),
                (45.8340, 9.3025),
            ],
            start_elev_m=394,
            surface="paved",
            surface_inferred=False,
            stages=[
                (1000, 0.105),
                (1200, 0.115),
                (600, 0.055),
                (900, 0.145),
                (1100, 0.165),
                (1300, 0.075),
                (1200, 0.049),
            ],
        ),
        _build_climb(
            climb_id="it-lombardy-madonna-del-ghisallo-bellagio-s1",
            name="Madonna del Ghisallo (da Bellagio) — Section 1",
            region="Lombardy · Lago di Como",
            waypoints=[
                (45.9845, 9.2610),
                (45.9710, 9.2575),
                (45.9560, 9.2590),
                (45.9465, 9.2615),
            ],
            start_elev_m=224,
            surface="paved",
            surface_inferred=False,
            stages=[
                (1000, 0.078),
                (1500, 0.112),
                (1500, 0.072),
                (1500, 0.045),
            ],
            continuation={
                "nextClimbId": "it-lombardy-madonna-del-ghisallo-bellagio-s2",
                "gapM": 1150,
                "gapLossM": 16.0,
            },
        ),
        _build_climb(
            climb_id="it-lombardy-madonna-del-ghisallo-bellagio-s2",
            name="Madonna del Ghisallo (da Bellagio) — Section 2",
            region="Lombardy · Lago di Como",
            waypoints=[
                (45.9395, 9.2632),
                (45.9345, 9.2642),
                (45.9293, 9.2652),
            ],
            start_elev_m=636.5,
            surface="paved",
            surface_inferred=False,
            stages=[
                (350, 0.025),
                (1600, 0.092),
            ],
        ),
        _build_climb(
            climb_id="it-alto-adige-passo-dello-stelvio-prato",
            name="Passo dello Stelvio (da Prato allo Stelvio)",
            region="Alps · Alto Adige",
            # Crosses cell boundary: base in 93_21 (lon >= 10.5), summit in 93_20 (lon < 10.5)
            waypoints=[
                (46.6185, 10.5915),
                (46.5920, 10.5480),
                (46.5655, 10.5110),
                (46.5440, 10.4820),
                (46.5286, 10.4533),
            ],
            start_elev_m=950,
            surface="paved",
            surface_inferred=False,
            stages=[
                (4000, 0.052),
                (3500, 0.064),
                (4500, 0.078),
                (6000, 0.084),
                (4000, 0.088),
                (2300, 0.077),
            ],
        ),
        _build_climb(
            climb_id="it-lombardy-muro-di-sormano",
            name="Muro di Sormano",
            region="Lombardy · Triangolo Lariano",
            waypoints=[
                (45.8758, 9.2478),
                (45.8712, 9.2485),
                (45.8674, 9.2492),
                (45.8648, 9.2498),
            ],
            start_elev_m=834,
            surface="paved",
            surface_inferred=False,
            stages=[
                (400, 0.120),
                (500, 0.165),
                (500, 0.215),
                (400, 0.130),
            ],
        ),
        _build_climb(
            climb_id="it-lombardy-colle-brianza-lissolo",
            name="Colle Brianza / Lissolo (da S. Maria Hoè)",
            region="Lombardy · Brianza",
            waypoints=[
                (45.7445, 9.3695),
                (45.7495, 9.3640),
                (45.7542, 9.3585),
                (45.7585, 9.3540),
            ],
            start_elev_m=340,
            surface="paved",
            surface_inferred=True,
            stages=[
                (900, 0.058),
                (1200, 0.072),
                (800, 0.075),
                (500, 0.052),
            ],
        ),
        # 7–13: Additional Lombardy road, gravel, and cobble test cases
        _build_climb(
            climb_id="it-lombardy-colma-di-sormano-nesso",
            name="Colma di Sormano (da Nesso)",
            region="Lombardy · Triangolo Lariano",
            waypoints=[
                (45.9135, 9.1562),
                (45.8990, 9.1790),
                (45.8825, 9.2110),
                (45.8690, 9.2355),
                (45.8648, 9.2498),
            ],
            start_elev_m=210,
            surface="paved",
            surface_inferred=False,
            stages=[
                (2200, 0.088),
                (3000, 0.076),
                (2600, 0.068),
                (600, 0.015),
                (400, -0.030),  # Minor -12 m dip near Pian del Tivano (1,000 m <= 10%)
                (1800, 0.065),
                (2200, 0.082),
            ],
        ),
        _build_climb(
            climb_id="it-lombardy-valcava-torre-de-busi",
            name="Valcava (da Torre de' Busi)",
            region="Lombardy · Valle San Martino",
            # Crosses cell boundary: base in 91_18 (lon < 9.5), summit in 91_19 (lon >= 9.5)
            waypoints=[
                (45.7745, 9.4820),
                (45.7778, 9.4935),
                (45.7805, 9.5050),
                (45.7835, 9.5180),
            ],
            start_elev_m=412,
            surface="paved",
            surface_inferred=False,
            stages=[
                (2400, 0.068),
                (3200, 0.085),
                (3600, 0.094),
                (2400, 0.078),
            ],
        ),
        _build_climb(
            climb_id="it-lombardy-montevecchia-lomaniga",
            name="Montevecchia (da Lomaniga)",
            region="Lombardy · Brianza",
            waypoints=[
                (45.6955, 9.3770),
                (45.7010, 9.3792),
                (45.7068, 9.3812),
            ],
            start_elev_m=315,
            surface="paved",
            surface_inferred=False,
            stages=[
                (500, 0.082),
                (600, 0.118),
                (500, 0.096),
            ],
        ),
        _build_climb(
            climb_id="it-lombardy-alpe-del-vicere-albavilla",
            name="Alpe del Vicerè (da Albavilla)",
            region="Lombardy · Triangolo Lariano",
            waypoints=[
                (45.8025, 9.1852),
                (45.8120, 9.1885),
                (45.8210, 9.1912),
                (45.8290, 9.1930),
            ],
            start_elev_m=430,
            surface="paved",
            surface_inferred=False,
            stages=[
                (1400, 0.088),
                (1800, 0.096),
                (1800, 0.098),
            ],
        ),
        _build_climb(
            climb_id="it-lombardy-monte-barro-strada-bianca",
            name="Monte Barro — Strada Bianca (da Galbiate)",
            region="Lombardy · Lecco",
            waypoints=[
                (45.8152, 9.3785),
                (45.8218, 9.3745),
                (45.8280, 9.3712),
                (45.8335, 9.3690),
            ],
            start_elev_m=370,
            surface="gravel",
            surface_inferred=False,
            stages=[
                (1200, 0.075),
                (1600, 0.092),
                (1400, 0.084),
            ],
        ),
        _build_climb(
            climb_id="it-lombardy-pian-dei-resinelli-forestale",
            name="Pian dei Resinelli — Sentiero Forestale (da Ballabio)",
            region="Lombardy · Grigne",
            waypoints=[
                (45.9012, 9.4235),
                (45.9025, 9.4120),
                (45.9036, 9.4015),
                (45.9045, 9.3910),
            ],
            start_elev_m=660,
            surface="gravel",
            surface_inferred=True,
            stages=[
                (1800, 0.082),
                (2000, 0.105),
                (1400, 0.078),
            ],
        ),
        _build_climb(
            climb_id="it-lombardy-bergamo-alta-porta-dipinta",
            name="Bergamo Alta — Via Porta Dipinta",
            region="Lombardy · Bergamo",
            waypoints=[
                (45.7025, 9.6690),
                (45.7034, 9.6656),
                (45.7042, 9.6625),
            ],
            start_elev_m=265,
            surface="cobbles",
            surface_inferred=False,
            stages=[
                (400, 0.078),
                (400, 0.115),
                (300, 0.095),
            ],
        ),
        # 14–17: High-altitude Alpine / Dolomites / Pyrenees climbs (> 1,500 m)
        _build_climb(
            climb_id="it-lombardy-passo-san-marco-morbegno",
            name="Passo San Marco (da Morbegno)",
            region="Lombardy · Valtellina",
            waypoints=[
                (46.1355, 9.5695),
                (46.1100, 9.5860),
                (46.0810, 9.6030),
                (46.0610, 9.6150),
                (46.0472, 9.6225),
            ],
            start_elev_m=262,
            surface="paved",
            surface_inferred=False,
            stages=[
                (5000, 0.062),
                (6000, 0.071),
                (5500, 0.076),
                (500, -0.030),  # Brief dip (-15 m) near Albaredo (500 m <= 1,000 m)
                (4200, 0.069),
                (5000, 0.056),
            ],
        ),
        _build_climb(
            climb_id="it-lombardy-passo-gavia-ponte-di-legno",
            name="Passo Gavia (da Ponte di Legno)",
            region="Lombardy · Alta Valle Camonica",
            waypoints=[
                (46.2605, 10.5095),
                (46.2860, 10.5020),
                (46.3140, 10.4945),
                (46.3435, 10.4875),
            ],
            start_elev_m=1258,
            surface="paved",
            surface_inferred=False,
            stages=[
                (4500, 0.058),
                (5000, 0.088),
                (4800, 0.096),
                (3000, 0.066),
            ],
        ),
        _build_climb(
            climb_id="it-dolomites-passo-pordoi-arabba",
            name="Passo Pordoi (da Arabba)",
            region="Veneto · Dolomites",
            waypoints=[
                (46.4975, 11.8740),
                (46.4940, 11.8535),
                (46.4905, 11.8325),
                (46.4875, 11.8125),
            ],
            start_elev_m=1602,
            surface="paved",
            surface_inferred=False,
            stages=[
                (3200, 0.064),
                (3400, 0.071),
                (2800, 0.068),
            ],
        ),
        _build_climb(
            climb_id="fr-pyrenees-col-du-tourmalet-luz",
            name="Col du Tourmalet (da Luz-Saint-Sauveur)",
            region="Occitanie · Pyrenees",
            # Crosses prime meridian: base in 85_-1 (lon < 0), summit in 85_0 (lon >= 0)
            waypoints=[
                (42.8725, -0.0035),
                (42.8810, 0.0380),
                (42.8935, 0.0860),
                (42.9020, 0.1180),
                (42.9082, 0.1453),
            ],
            start_elev_m=711,
            surface="paved",
            surface_inferred=False,
            stages=[
                (4200, 0.064),
                (4600, 0.075),
                (5200, 0.082),
                (4400, 0.083),
            ],
        ),
    ]


def _gzip_bytes_deterministic(payload: dict[str, Any]) -> bytes:
    raw = json.dumps(
        payload, ensure_ascii=False, separators=(",", ":"), sort_keys=True
    ).encode("utf-8")
    buf = io.BytesIO()
    with gzip.GzipFile(
        fileobj=buf, mode="wb", compresslevel=9, mtime=0
    ) as gz:
        gz.write(raw)
    return buf.getvalue()


def build_fixture(output_dir: Path = DEFAULT_OUTPUT_DIR) -> dict[str, Any]:
    """Generate manifest.json and versioned gzipped spatial chunks deterministically."""
    climbs = _fixture_climbs()
    grouped: dict[tuple[int, int], list[dict[str, Any]]] = defaultdict(list)

    for climb in climbs:
        cell = assign_cell(climb["baseLat"], climb["baseLon"])
        grouped[cell].append(climb)

    chunk_prefix = f"v1/{BUILD_ID}/chunks"
    chunk_dir = output_dir / chunk_prefix
    chunk_dir.mkdir(parents=True, exist_ok=True)

    # Remove stale chunk files if rebuilding into an existing directory
    for existing in chunk_dir.glob("*.json.gz"):
        existing.unlink()

    cells_manifest: dict[str, dict[str, int]] = {}
    for lat_idx, lon_idx in sorted(grouped.keys()):
        key = cell_key(lat_idx, lon_idx)
        cell_climbs = sorted(grouped[(lat_idx, lon_idx)], key=lambda c: c["id"])
        chunk_payload = {
            "schemaVersion": 1,
            "buildId": BUILD_ID,
            "cellKey": key,
            "latIdx": lat_idx,
            "lonIdx": lon_idx,
            "bounds": cell_bounds(lat_idx, lon_idx),
            "climbs": cell_climbs,
        }
        gz_data = _gzip_bytes_deterministic(chunk_payload)
        chunk_path = chunk_dir / f"{key}.json.gz"
        chunk_path.write_bytes(gz_data)
        cells_manifest[key] = {
            "climbCount": len(cell_climbs),
            "byteSizeGz": len(gz_data),
        }

    manifest = {
        "schemaVersion": 1,
        "buildId": BUILD_ID,
        "datasetScope": "fixture",
        "generatedAt": GENERATED_AT,
        "chunkPrefix": chunk_prefix,
        "cellSizeDeg": CELL_SIZE_DEG,
        "stepM": STEP_M,
        "coverage": EUROPE_COVERAGE,
        "totalClimbs": len(climbs),
        "cells": cells_manifest,
    }

    manifest_path = output_dir / "manifest.json"
    manifest_path.write_text(
        json.dumps(manifest, indent=2, ensure_ascii=False) + "\n",
        encoding="utf-8",
    )
    return manifest


def main(argv: list[str] | None = None) -> int:
    args = sys.argv[1:] if argv is None else argv
    out_dir = Path(args[0]) if args else DEFAULT_OUTPUT_DIR
    manifest = build_fixture(out_dir)
    print(
        f"Built {manifest['buildId']} in {out_dir}: "
        f"{manifest['totalClimbs']} climbs across {len(manifest['cells'])} cells"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
