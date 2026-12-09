"""Tests for WattClimb v1 schemas, spatial grid helpers, validator, and fixture."""

from __future__ import annotations

import copy
import gzip
import json
from pathlib import Path

import pytest
from jsonschema import Draft202012Validator

from schemas.build_fixture import build_fixture
from schemas.grid import (
    assign_cell,
    cell_bounds,
    cell_key,
    haversine_km,
    parse_cell_key,
)
from schemas.polyline import decode_polyline5, encode_polyline5
from schemas.validate import DEFAULT_SCHEMA_DIR, load_validators, validate_dataset

REPO_ROOT = Path(__file__).resolve().parent.parent
FIXTURE_DIR = REPO_ROOT / "fixtures" / "climb-data"


def _load_fixture_climbs() -> tuple[dict, list[dict]]:
    manifest = json.loads((FIXTURE_DIR / "manifest.json").read_text(encoding="utf-8"))
    climbs: list[dict] = []
    for key in manifest["cells"]:
        chunk_path = FIXTURE_DIR / manifest["chunkPrefix"] / f"{key}.json.gz"
        with gzip.open(chunk_path, "rt", encoding="utf-8") as fh:
            chunk = json.load(fh)
        climbs.extend(chunk["climbs"])
    return manifest, climbs


def test_meta_schemas_are_valid_draft_2020_12() -> None:
    for name in ("manifest.schema.json", "climb.schema.json", "chunk.schema.json"):
        raw = json.loads((DEFAULT_SCHEMA_DIR / name).read_text(encoding="utf-8"))
        Draft202012Validator.check_schema(raw)


def test_assign_cell_boundaries_and_clamping() -> None:
    assert assign_cell(45.0, 9.0) == (90, 18)
    assert assign_cell(45.49999, 9.49999) == (90, 18)
    assert assign_cell(45.5, 9.5) == (91, 19)
    assert assign_cell(46.0, 9.0) == (92, 18)

    # Negative coordinates (prime meridian / southern hemisphere)
    assert assign_cell(42.8725, -0.0035) == (85, -1)
    assert assign_cell(0.0, -0.5) == (0, -1)
    assert assign_cell(-0.0001, -0.5001) == (-1, -2)

    # Exact endpoints clamp cleanly
    assert assign_cell(-90.0, -180.0) == (-180, -360)
    assert assign_cell(90.0, 180.0) == (179, 359)

    with pytest.raises(ValueError):
        assign_cell(90.001, 0.0)
    with pytest.raises(ValueError):
        assign_cell(0.0, -180.001)


def test_cell_key_and_bounds_round_trip() -> None:
    for lat_idx, lon_idx in ((91, 18), (85, -1), (-180, -360), (179, 359)):
        key = cell_key(lat_idx, lon_idx)
        assert parse_cell_key(key) == (lat_idx, lon_idx)
        bounds = cell_bounds(lat_idx, lon_idx)
        assert bounds["maxLat"] - bounds["minLat"] == 0.5
        assert bounds["maxLon"] - bounds["minLon"] == 0.5

    for bad_key in ("91_abc", "91", "180_0", "-181_0", "0_360", "0_-361"):
        with pytest.raises(ValueError):
            parse_cell_key(bad_key)

    assert haversine_km(45.8165, 9.2768, 45.8165, 9.2768) == 0.0


def test_polyline5_round_trip_including_negative_coords() -> None:
    coords = [(42.8725, -0.0035), (42.8935, 0.0860), (42.9082, 0.1453)]
    encoded = encode_polyline5(coords)
    decoded = decode_polyline5(encoded)
    assert len(decoded) == len(coords)
    for (lat_a, lon_a), (lat_b, lon_b) in zip(coords, decoded):
        assert abs(lat_a - lat_b) <= 1e-5
        assert abs(lon_a - lon_b) <= 1e-5

    with pytest.raises(ValueError):
        decode_polyline5(encoded[:-1])


def test_committed_fixture_passes_full_validation_and_size_budget() -> None:
    report = validate_dataset(FIXTURE_DIR)
    assert report.ok, f"Validation errors: {report.errors}"
    assert report.build_id == "fixture-v1"
    assert 10 <= report.climb_count <= 20
    assert report.climb_count == 17
    assert report.chunk_count == 7

    # Total committed fixture size must stay well under 100 KB
    disk_bytes = sum(p.stat().st_size for p in FIXTURE_DIR.rglob("*") if p.is_file())
    assert disk_bytes == report.total_bytes
    assert disk_bytes < 100 * 1024


def test_committed_fixture_exercises_all_required_scenarios() -> None:
    manifest, climbs = _load_fixture_climbs()
    by_id = {c["id"]: c for c in climbs}
    assert len(by_id) == len(climbs) == manifest["totalClimbs"]

    # Benchmark climbs from #10 present (Ghisallo split uniformly into S1 -> S2)
    for expected_id in (
        "it-lombardy-monte-cornizzolo-eupilio",
        "it-lombardy-madonna-del-ghisallo-bellagio-s1",
        "it-lombardy-madonna-del-ghisallo-bellagio-s2",
        "it-alto-adige-passo-dello-stelvio-prato",
        "it-lombardy-muro-di-sormano",
        "it-lombardy-colle-brianza-lissolo",
    ):
        assert expected_id in by_id

    ghisallo_s1 = by_id["it-lombardy-madonna-del-ghisallo-bellagio-s1"]
    assert ghisallo_s1["continuation"] == {
        "nextClimbId": "it-lombardy-madonna-del-ghisallo-bellagio-s2",
        "gapM": 1150,
        "gapLossM": 16.0,
    }

    assert any(c["surface"] == "paved" and not c["surfaceInferred"] for c in climbs)
    assert any(c["surface"] == "paved" and c["surfaceInferred"] for c in climbs)
    assert any(c["surface"] == "gravel" and not c["surfaceInferred"] for c in climbs)
    assert any(c["surface"] == "gravel" and c["surfaceInferred"] for c in climbs)
    assert any(c["surface"] == "cobbles" for c in climbs)
    assert any(c["lossM"] > 0 for c in climbs)
    assert any(c["maxElevM"] > 1500 for c in climbs)
    assert any(assign_cell(c["baseLat"], c["baseLon"])[1] < 0 for c in climbs)

    # Border-crossing climbs exist and are stored ONLY in their base cell
    cross_border = [
        c
        for c in climbs
        if assign_cell(c["baseLat"], c["baseLon"])
        != assign_cell(c["summitLat"], c["summitLon"])
    ]
    assert len(cross_border) >= 3


def test_fixture_builder_is_byte_deterministic(tmp_path: Path) -> None:
    build_fixture(tmp_path)
    report = validate_dataset(tmp_path)
    assert report.ok, f"Temp fixture errors: {report.errors}"

    committed_files = {
        p.relative_to(FIXTURE_DIR): p.read_bytes()
        for p in FIXTURE_DIR.rglob("*")
        if p.is_file()
    }
    generated_files = {
        p.relative_to(tmp_path): p.read_bytes()
        for p in tmp_path.rglob("*")
        if p.is_file()
    }
    assert set(committed_files.keys()) == set(generated_files.keys())
    for rel_path, expected_bytes in committed_files.items():
        assert generated_files[rel_path] == expected_bytes, f"Mismatch in {rel_path}"


def test_schema_rejects_invalid_manifest_chunk_and_climb() -> None:
    validators = load_validators()
    manifest, climbs = _load_fixture_climbs()
    sample_climb = climbs[0]

    # Climb rejections
    bad_percent_grade = copy.deepcopy(sample_climb)
    bad_percent_grade["avgGrade"] = 9.8  # Percent instead of decimal fraction
    assert not validators["climb"].is_valid(bad_percent_grade)

    bad_short = copy.deepcopy(sample_climb)
    bad_short["lengthM"] = 250
    assert not validators["climb"].is_valid(bad_short)

    bad_step_mult = copy.deepcopy(sample_climb)
    bad_step_mult["lengthM"] = 310
    assert not validators["climb"].is_valid(bad_step_mult)

    bad_surface = copy.deepcopy(sample_climb)
    bad_surface["surface"] = "dirt"
    assert not validators["climb"].is_valid(bad_surface)

    bad_extra = copy.deepcopy(sample_climb)
    bad_extra["extraField"] = 123
    assert not validators["climb"].is_valid(bad_extra)

    bad_missing = copy.deepcopy(sample_climb)
    del bad_missing["polyline5"]
    assert not validators["climb"].is_valid(bad_missing)

    bad_cont = copy.deepcopy(sample_climb)
    bad_cont["continuation"] = {
        "nextClimbId": "other-climb",
        "gapM": 500,
        "gapLossM": 5.0,
        "extra": True,
    }
    assert not validators["climb"].is_valid(bad_cont)

    # Manifest rejections (including unevaluatedProperties on $defs/boundingBox)
    bad_version = copy.deepcopy(manifest)
    bad_version["schemaVersion"] = 2
    assert not validators["manifest"].is_valid(bad_version)

    bad_cell_key = copy.deepcopy(manifest)
    bad_cell_key["cells"]["bad_key"] = {"climbCount": 1}
    assert not validators["manifest"].is_valid(bad_cell_key)

    bad_bounds_extra = copy.deepcopy(manifest)
    bad_bounds_extra["coverage"]["bounds"]["extra"] = 1
    assert not validators["manifest"].is_valid(bad_bounds_extra)

    bad_box_extra = copy.deepcopy(manifest)
    bad_box_extra["coverage"]["boxes"][0]["extra"] = 1
    assert not validators["manifest"].is_valid(bad_box_extra)

    # Chunk rejection
    chunk_path = FIXTURE_DIR / manifest["chunkPrefix"] / "91_18.json.gz"
    with gzip.open(chunk_path, "rt", encoding="utf-8") as fh:
        sample_chunk = json.load(fh)
    bad_chunk = copy.deepcopy(sample_chunk)
    bad_chunk["climbs"] = []
    assert not validators["chunk"].is_valid(bad_chunk)


def test_semantic_validator_catches_manifest_polyline_and_continuation_errors(
    tmp_path: Path,
) -> None:
    # 1. Coverage bounds excluding a box + out-of-range manifest cell key
    build_fixture(tmp_path)
    manifest_path = tmp_path / "manifest.json"
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    manifest["coverage"]["bounds"]["minLat"] = 34.5
    manifest["cells"]["200_0"] = {"climbCount": 1}
    manifest_path.write_text(json.dumps(manifest), encoding="utf-8")

    report_manifest = validate_dataset(tmp_path)
    assert not report_manifest.ok
    assert any("outside coverage.bounds" in err for err in report_manifest.errors)
    assert any("latIdx out of [-180, 179]" in err for err in report_manifest.errors)

    # 2. Polyline longer than lengthM + broken continuation target + self-reference
    build_fixture(tmp_path)
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    chunk_dir = tmp_path / manifest["chunkPrefix"]
    c_path = chunk_dir / "91_19.json.gz"
    with gzip.open(c_path, "rt", encoding="utf-8") as fh:
        chunk_91_19 = json.load(fh)

    climb = chunk_91_19["climbs"][0]
    climb["polyline5"] = encode_polyline5(
        [
            (climb["baseLat"], climb["baseLon"]),
            (climb["baseLat"] + 0.05, climb["baseLon"] + 0.05),
            (climb["summitLat"], climb["summitLon"]),
        ]
    )
    climb["continuation"] = {
        "nextClimbId": "missing-target-climb",
        "gapM": 500,
        "gapLossM": 5.0,
    }
    gz_bytes = gzip.compress(json.dumps(chunk_91_19).encode("utf-8"), mtime=0)
    c_path.write_bytes(gz_bytes)
    manifest["cells"]["91_19"]["byteSizeGz"] = len(gz_bytes)
    manifest_path.write_text(json.dumps(manifest), encoding="utf-8")

    report_climb = validate_dataset(tmp_path)
    assert not report_climb.ok
    assert any("horizontal length" in err for err in report_climb.errors)
    assert any("not found in dataset" in err for err in report_climb.errors)


def test_semantic_validator_catches_cross_cell_duplicates_and_orphans(
    tmp_path: Path,
) -> None:
    build_fixture(tmp_path)
    manifest_path = tmp_path / "manifest.json"
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    chunk_dir = tmp_path / manifest["chunkPrefix"]

    # Duplicate Stelvio (base in 93_21, summit in 93_20) into chunk 91_19 -> must fail
    stelvio_path = chunk_dir / "93_21.json.gz"
    target_path = chunk_dir / "91_19.json.gz"
    with gzip.open(stelvio_path, "rt", encoding="utf-8") as fh:
        stelvio_chunk = json.load(fh)
    with gzip.open(target_path, "rt", encoding="utf-8") as fh:
        target_chunk = json.load(fh)

    target_chunk["climbs"].append(copy.deepcopy(stelvio_chunk["climbs"][0]))
    gz_bytes = gzip.compress(json.dumps(target_chunk).encode("utf-8"), mtime=0)
    target_path.write_bytes(gz_bytes)
    manifest["cells"]["91_19"]["climbCount"] = len(target_chunk["climbs"])
    manifest["cells"]["91_19"]["byteSizeGz"] = len(gz_bytes)
    manifest["totalClimbs"] += 1
    manifest_path.write_text(json.dumps(manifest), encoding="utf-8")

    report = validate_dataset(tmp_path)
    assert not report.ok
    assert any("Duplicate Climb ID" in err for err in report.errors)
    assert any("belongs to cell 93_21" in err for err in report.errors)

    # Orphaned chunk file check
    (chunk_dir / "99_99.json.gz").write_bytes(b"orphan")
    report_orphan = validate_dataset(tmp_path)
    assert any("Orphaned files" in err for err in report_orphan.errors)
