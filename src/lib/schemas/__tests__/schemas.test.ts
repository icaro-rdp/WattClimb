import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { describe, expect, it } from "vitest";
import {
  ChunkSchema,
  ClimbSchema,
  ManifestSchema,
} from "@/lib/schemas";

const FIXTURE_DIR = path.resolve(process.cwd(), "fixtures", "climb-data");

function readFixtureManifestRaw(): Record<string, unknown> {
  const raw = fs.readFileSync(path.join(FIXTURE_DIR, "manifest.json"), "utf-8");
  return JSON.parse(raw) as Record<string, unknown>;
}

function readFixtureChunkRaw(
  chunkPrefix: string,
  cellKey: string
): Record<string, unknown> {
  const gzBytes = fs.readFileSync(
    path.join(FIXTURE_DIR, chunkPrefix, `${cellKey}.json.gz`)
  );
  const jsonText = zlib.gunzipSync(gzBytes).toString("utf-8");
  return JSON.parse(jsonText) as Record<string, unknown>;
}

describe("WattClimb v1 Zod schemas", () => {
  it("validates the committed fixture manifest and all 7 gzipped chunks", () => {
    const rawManifest = readFixtureManifestRaw();
    const manifest = ManifestSchema.parse(rawManifest);

    expect(manifest.schemaVersion).toBe(1);
    expect(manifest.buildId).toBe("fixture-v1");
    expect(manifest.totalClimbs).toBe(17);

    let totalClimbs = 0;
    for (const [cellKey, cellMeta] of Object.entries(manifest.cells)) {
      const rawChunk = readFixtureChunkRaw(manifest.chunkPrefix, cellKey);
      const chunk = ChunkSchema.parse(rawChunk);
      expect(chunk.cellKey).toBe(cellKey);
      expect(chunk.climbs).toHaveLength(cellMeta.climbCount);
      totalClimbs += chunk.climbs.length;
    }

    expect(totalClimbs).toBe(manifest.totalClimbs);
  });

  it("rejects unknown extra fields, mismatched lengthM, and admission gate violations", () => {
    const manifest = ManifestSchema.parse(readFixtureManifestRaw());
    const firstKey = Object.keys(manifest.cells)[0]!;
    const chunk = ChunkSchema.parse(
      readFixtureChunkRaw(manifest.chunkPrefix, firstKey)
    );
    const validClimb = chunk.climbs[0]!;

    expect(ClimbSchema.safeParse({ ...validClimb, extraField: 1 }).success).toBe(
      false
    );

    expect(
      ClimbSchema.safeParse({
        ...validClimb,
        lengthM: validClimb.lengthM + 25,
      }).success
    ).toBe(false);

    // Fails lengthM * avgGrade% >= 2500 (e.g., 300 m * 3.0% = 900 < 2500)
    expect(
      ClimbSchema.safeParse({
        ...validClimb,
        lengthM: 300,
        avgGrade: 0.03,
        profile: {
          stepM: 25,
          startElevCm: 20000,
          elevDeltaCm: Array.from({ length: 12 }, () => 75),
        },
      }).success
    ).toBe(false);
  });

  it("rejects invalid manifest chunkPrefix, invalid generatedAt, and out-of-bounds coverage boxes", () => {
    const rawManifest = readFixtureManifestRaw();
    expect(
      ManifestSchema.safeParse({
        ...rawManifest,
        chunkPrefix: "v1/other-build/chunks",
      }).success
    ).toBe(false);

    expect(
      ManifestSchema.safeParse({
        ...rawManifest,
        generatedAt: "2026-99-99T99:99:99Z",
      }).success
    ).toBe(false);
    expect(
      ManifestSchema.safeParse({
        ...rawManifest,
        generatedAt: "2026-02-30T00:00:00Z",
      }).success
    ).toBe(false);
    expect(
      ManifestSchema.safeParse({
        ...rawManifest,
        generatedAt: "2026-12-09T10:30:45.123Z",
      }).success
    ).toBe(true);

    const coverage = rawManifest.coverage as {
      region: string;
      bounds: Record<string, number>;
      boxes: Array<Record<string, unknown>>;
    };
    expect(
      ManifestSchema.safeParse({
        ...rawManifest,
        coverage: {
          ...coverage,
          boxes: [
            {
              ...coverage.boxes[0],
              maxLat: 89,
            },
          ],
        },
      }).success
    ).toBe(false);
  });

  it("rejects mismatched cellKey or climb base coordinates in wrong cell", () => {
    const manifest = ManifestSchema.parse(readFixtureManifestRaw());
    const chunk = ChunkSchema.parse(
      readFixtureChunkRaw(manifest.chunkPrefix, "91_18")
    );

    expect(
      ChunkSchema.safeParse({
        ...chunk,
        cellKey: "91_19",
      }).success
    ).toBe(false);

    const movedClimb = {
      ...chunk.climbs[0]!,
      baseLat: 46.5, // latIdx 93 != 91
    };
    expect(
      ChunkSchema.safeParse({
        ...chunk,
        climbs: [movedClimb],
      }).success
    ).toBe(false);
  });
});
