"""Schema and invariant validator for WattClimb v1 static Climb datasets."""

from __future__ import annotations

import gzip
import json
import sys
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

from jsonschema import Draft202012Validator, FormatChecker
from referencing import Registry, Resource

try:
    from schemas.grid import (
        assign_cell,
        cell_bounds,
        cell_key,
        haversine_km,
        parse_cell_key,
    )
    from schemas.polyline import decode_polyline5
    from schemas.profile import compute_profile_stats
except ImportError:
    from grid import (
        assign_cell,
        cell_bounds,
        cell_key,
        haversine_km,
        parse_cell_key,
    )
    from polyline import decode_polyline5
    from profile import compute_profile_stats

DEFAULT_SCHEMA_DIR = Path(__file__).resolve().parent / "v1"


@dataclass
class ValidationReport:
    """Result of validating a WattClimb dataset directory."""

    dataset_dir: Path
    build_id: str | None = None
    chunk_count: int = 0
    climb_count: int = 0
    total_bytes: int = 0
    errors: list[str] = field(default_factory=list)

    @property
    def ok(self) -> bool:
        return len(self.errors) == 0


def load_validators(
    schema_dir: Path = DEFAULT_SCHEMA_DIR,
) -> dict[str, Draft202012Validator]:
    """Load Draft 2020-12 validators with offline local $ref resolution."""
    schema_files = {
        "manifest": schema_dir / "manifest.schema.json",
        "climb": schema_dir / "climb.schema.json",
        "chunk": schema_dir / "chunk.schema.json",
    }
    schemas: dict[str, dict[str, Any]] = {}
    registry = Registry()

    for key, path in schema_files.items():
        data = json.loads(path.read_text(encoding="utf-8"))
        Draft202012Validator.check_schema(data)
        schemas[key] = data
        resource = Resource.from_contents(data)
        registry = registry.with_resource(data["$id"], resource)

    format_checker = FormatChecker()
    return {
        key: Draft202012Validator(
            schema, registry=registry, format_checker=format_checker
        )
        for key, schema in schemas.items()
    }


def _validate_manifest_semantics(manifest: dict[str, Any]) -> list[str]:
    errors: list[str] = []
    coverage = manifest["coverage"]
    bounds = coverage["bounds"]

    if bounds["minLat"] >= bounds["maxLat"]:
        errors.append(
            f"manifest.coverage.bounds: minLat ({bounds['minLat']}) >= maxLat ({bounds['maxLat']})"
        )
    if bounds["minLon"] >= bounds["maxLon"]:
        errors.append(
            f"manifest.coverage.bounds: minLon ({bounds['minLon']}) >= maxLon ({bounds['maxLon']})"
        )

    for idx, box in enumerate(coverage["boxes"]):
        name = box["name"]
        if box["minLat"] >= box["maxLat"]:
            errors.append(
                f"manifest.coverage.boxes[{idx}] ({name}): minLat >= maxLat"
            )
        if box["minLon"] >= box["maxLon"]:
            errors.append(
                f"manifest.coverage.boxes[{idx}] ({name}): minLon >= maxLon"
            )
        if (
            box["minLat"] < bounds["minLat"]
            or box["maxLat"] > bounds["maxLat"]
            or box["minLon"] < bounds["minLon"]
            or box["maxLon"] > bounds["maxLon"]
        ):
            errors.append(
                f"manifest.coverage.boxes[{idx}] ({name}) extends outside coverage.bounds"
            )

    for key in manifest["cells"]:
        try:
            parse_cell_key(key)
        except ValueError as exc:
            errors.append(f"manifest.cells[{key!r}]: {exc}")

    return errors


def _validate_climb_semantics(
    climb: dict[str, Any], chunk_lat_idx: int, chunk_lon_idx: int
) -> list[str]:
    errors: list[str] = []
    cid = climb["id"]

    expected_cell = assign_cell(climb["baseLat"], climb["baseLon"])
    if expected_cell != (chunk_lat_idx, chunk_lon_idx):
        errors.append(
            f"Climb {cid}: base ({climb['baseLat']}, {climb['baseLon']}) "
            f"belongs to cell {cell_key(*expected_cell)}, found in "
            f"{cell_key(chunk_lat_idx, chunk_lon_idx)}"
        )

    profile = climb["profile"]
    stats = compute_profile_stats(
        profile["stepM"], profile["startElevCm"], profile["elevDeltaCm"]
    )
    if climb["lengthM"] != stats.length_m:
        errors.append(
            f"Climb {cid}: lengthM ({climb['lengthM']}) != profile length ({stats.length_m})"
        )
    if abs(climb["gainM"] - stats.gain_m) > 0.15:
        errors.append(
            f"Climb {cid}: gainM ({climb['gainM']}) != profile gain ({stats.gain_m:.2f})"
        )
    if abs(climb["lossM"] - stats.loss_m) > 0.15:
        errors.append(
            f"Climb {cid}: lossM ({climb['lossM']}) != profile loss ({stats.loss_m:.2f})"
        )
    if abs(climb["maxElevM"] - stats.max_elev_m) > 0.15:
        errors.append(
            f"Climb {cid}: maxElevM ({climb['maxElevM']}) != profile max ({stats.max_elev_m:.2f})"
        )
    if abs(climb["avgGrade"] - stats.avg_grade) > 0.0005:
        errors.append(
            f"Climb {cid}: avgGrade ({climb['avgGrade']}) != profile avg ({stats.avg_grade:.5f})"
        )
    if abs(climb["steepest100mGrade"] - stats.steepest_100m_grade) > 0.0005:
        errors.append(
            f"Climb {cid}: steepest100mGrade ({climb['steepest100mGrade']}) != "
            f"profile steepest 100m ({stats.steepest_100m_grade:.5f})"
        )
    if abs(climb["steepest1kmGrade"] - stats.steepest_1km_grade) > 0.0005:
        errors.append(
            f"Climb {cid}: steepest1kmGrade ({climb['steepest1kmGrade']}) != "
            f"profile steepest 1km ({stats.steepest_1km_grade:.5f})"
        )

    # Minimum Climb admission gate from spec §3
    admission_metric = climb["lengthM"] * (climb["avgGrade"] * 100.0)
    if admission_metric < 2500.0:
        errors.append(
            f"Climb {cid}: fails admission gate lengthM * avgGrade% = "
            f"{admission_metric:.1f} < 2500"
        )

    try:
        pts = decode_polyline5(climb["polyline5"])
    except ValueError as exc:
        errors.append(f"Climb {cid}: invalid polyline5 ({exc})")
    else:
        if len(pts) < 2:
            errors.append(f"Climb {cid}: polyline5 has fewer than 2 points")
        else:
            b_lat, b_lon = pts[0]
            s_lat, s_lon = pts[-1]
            if (
                abs(b_lat - climb["baseLat"]) > 2e-5
                or abs(b_lon - climb["baseLon"]) > 2e-5
            ):
                errors.append(
                    f"Climb {cid}: polyline5 start {pts[0]} != base "
                    f"({climb['baseLat']}, {climb['baseLon']})"
                )
            if (
                abs(s_lat - climb["summitLat"]) > 2e-5
                or abs(s_lon - climb["summitLon"]) > 2e-5
            ):
                errors.append(
                    f"Climb {cid}: polyline5 end {pts[-1]} != summit "
                    f"({climb['summitLat']}, {climb['summitLon']})"
                )

            poly_m = sum(
                haversine_km(
                    pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]
                )
                * 1000.0
                for i in range(len(pts) - 1)
            )
            if poly_m <= 0.0:
                errors.append(f"Climb {cid}: polyline5 has zero horizontal length")
            elif poly_m > climb["lengthM"]:
                errors.append(
                    f"Climb {cid}: polyline5 horizontal length ({poly_m:.1f} m) > "
                    f"lengthM ({climb['lengthM']} m)"
                )

    return errors


def validate_dataset(
    dataset_dir: Path | str, schema_dir: Path = DEFAULT_SCHEMA_DIR
) -> ValidationReport:
    """Validate a dataset directory (manifest.json + chunk .json.gz files)."""
    root = Path(dataset_dir)
    report = ValidationReport(dataset_dir=root)
    validators = load_validators(schema_dir)

    manifest_path = root / "manifest.json"
    if not manifest_path.is_file():
        report.errors.append(f"Missing manifest.json at {manifest_path}")
        return report

    report.total_bytes += manifest_path.stat().st_size
    try:
        manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    except json.JSONDecodeError as exc:
        report.errors.append(f"Invalid JSON in manifest.json: {exc}")
        return report

    manifest_errors = sorted(
        validators["manifest"].iter_errors(manifest), key=lambda e: list(e.path)
    )
    if manifest_errors:
        for err in manifest_errors:
            path_str = ".".join(str(p) for p in err.path) or "<root>"
            report.errors.append(f"manifest.json [{path_str}]: {err.message}")
        return report

    report.errors.extend(_validate_manifest_semantics(manifest))

    build_id = manifest["buildId"]
    report.build_id = build_id
    expected_prefix = f"v1/{build_id}/chunks"
    if manifest["chunkPrefix"] != expected_prefix:
        report.errors.append(
            f"manifest.chunkPrefix {manifest['chunkPrefix']!r} != {expected_prefix!r}"
        )

    chunk_dir = root / manifest["chunkPrefix"]
    if not chunk_dir.is_dir():
        report.errors.append(f"Missing chunk directory {chunk_dir}")
        return report

    seen_climb_ids: set[str] = set()
    continuations: list[tuple[str, str]] = []
    expected_chunk_files: set[str] = set()

    for key, cell_meta in manifest["cells"].items():
        filename = f"{key}.json.gz"
        expected_chunk_files.add(filename)
        chunk_path = chunk_dir / filename
        if not chunk_path.is_file():
            report.errors.append(f"Missing chunk file {chunk_path}")
            continue

        gz_size = chunk_path.stat().st_size
        report.total_bytes += gz_size
        if "byteSizeGz" in cell_meta and gz_size != cell_meta["byteSizeGz"]:
            report.errors.append(
                f"{filename}: byteSizeGz ({cell_meta['byteSizeGz']}) != disk size ({gz_size})"
            )

        try:
            with gzip.open(chunk_path, "rt", encoding="utf-8") as fh:
                chunk = json.load(fh)
        except (OSError, json.JSONDecodeError) as exc:
            report.errors.append(f"{filename}: failed to read gzip JSON ({exc})")
            continue

        chunk_errors = sorted(
            validators["chunk"].iter_errors(chunk), key=lambda e: list(e.path)
        )
        if chunk_errors:
            for err in chunk_errors:
                path_str = ".".join(str(p) for p in err.path) or "<root>"
                report.errors.append(f"{filename} [{path_str}]: {err.message}")
            continue

        report.chunk_count += 1
        if chunk["buildId"] != build_id:
            report.errors.append(
                f"{filename}: chunk.buildId ({chunk['buildId']}) != manifest ({build_id})"
            )
        if chunk["cellKey"] != key:
            report.errors.append(
                f"{filename}: chunk.cellKey ({chunk['cellKey']}) != manifest key ({key})"
            )
        expected_key = cell_key(chunk["latIdx"], chunk["lonIdx"])
        if chunk["cellKey"] != expected_key:
            report.errors.append(
                f"{filename}: chunk.cellKey ({chunk['cellKey']}) != {expected_key}"
            )
        expected_bounds = cell_bounds(chunk["latIdx"], chunk["lonIdx"])
        if chunk["bounds"] != expected_bounds:
            report.errors.append(
                f"{filename}: chunk.bounds {chunk['bounds']} != {expected_bounds}"
            )
        if len(chunk["climbs"]) != cell_meta["climbCount"]:
            report.errors.append(
                f"{filename}: climbs count ({len(chunk['climbs'])}) != "
                f"manifest climbCount ({cell_meta['climbCount']})"
            )

        for climb in chunk["climbs"]:
            cid = climb["id"]
            if cid in seen_climb_ids:
                report.errors.append(f"Duplicate Climb ID across chunks: {cid!r}")
            else:
                seen_climb_ids.add(cid)
            report.climb_count += 1
            if "continuation" in climb:
                continuations.append((cid, climb["continuation"]["nextClimbId"]))
            report.errors.extend(
                _validate_climb_semantics(climb, chunk["latIdx"], chunk["lonIdx"])
            )

    for source_id, next_id in continuations:
        if next_id == source_id:
            report.errors.append(
                f"Climb {source_id}: continuation.nextClimbId cannot reference itself"
            )
        elif next_id not in seen_climb_ids:
            report.errors.append(
                f"Climb {source_id}: continuation.nextClimbId {next_id!r} not found in dataset"
            )

    actual_files = {p.name for p in chunk_dir.iterdir() if p.is_file()}
    orphaned = sorted(actual_files - expected_chunk_files)
    if orphaned:
        report.errors.append(
            f"Orphaned files in {chunk_dir} not listed in manifest.cells: {orphaned}"
        )

    if report.climb_count != manifest["totalClimbs"]:
        report.errors.append(
            f"manifest.totalClimbs ({manifest['totalClimbs']}) != "
            f"actual total climbs ({report.climb_count})"
        )

    return report


def main(argv: list[str] | None = None) -> int:
    args = sys.argv[1:] if argv is None else argv
    if len(args) != 1:
        print("Usage: python schemas/validate.py <dataset-dir>", file=sys.stderr)
        return 2

    report = validate_dataset(Path(args[0]))
    if report.ok:
        print(
            f"OK: buildId={report.build_id} · {report.climb_count} climbs "
            f"across {report.chunk_count} chunks · {report.total_bytes} bytes total"
        )
        return 0

    print(
        f"FAILED: {len(report.errors)} error(s) in {report.dataset_dir}:",
        file=sys.stderr,
    )
    for err in report.errors:
        print(f"  - {err}", file=sys.stderr)
    return 1


if __name__ == "__main__":
    raise SystemExit(main())
