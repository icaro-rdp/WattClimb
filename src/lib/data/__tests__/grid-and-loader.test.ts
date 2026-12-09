import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { describe, expect, it } from "vitest";
import {
  assignCell,
  cellBounds,
  checkManifestCoverage,
  ClimbChunkLoader,
  formatCellKey,
  getCandidateCellKeys,
  getClimbDataBaseUrl,
  haversineKm,
  minDistancePointToCellKm,
  parseCellKey,
} from "@/lib/data";
import { ManifestSchema } from "@/lib/schemas";

const FIXTURE_DIR = path.resolve(process.cwd(), "fixtures", "climb-data");

function createFixtureFetch(options?: {
  decompressChunks?: boolean;
  onRequest?: (url: string) => void;
}): typeof fetch {
  return (async (input: RequestInfo | URL) => {
    const url = typeof input === "string" ? input : input.toString();
    options?.onRequest?.(url);

    const prefix = "https://local.test/api/climb-data/";
    if (!url.startsWith(prefix)) {
      return new Response("Not found", { status: 404 });
    }
    const relPath = url.slice(prefix.length);
    const fullPath = path.join(FIXTURE_DIR, relPath);
    if (!fs.existsSync(fullPath)) {
      return new Response("Not found", { status: 404 });
    }

    const bytes = fs.readFileSync(fullPath);
    if (relPath.endsWith(".json.gz") && options?.decompressChunks) {
      const jsonText = zlib.gunzipSync(bytes).toString("utf-8");
      return new Response(jsonText, {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }

    return new Response(bytes, {
      status: 200,
      headers: {
        "Content-Type": relPath.endsWith(".json.gz")
          ? "application/gzip"
          : "application/json",
      },
    });
  }) as typeof fetch;
}

describe("spatial grid helpers", () => {
  it("matches Python grid.py assign_cell and boundary semantics", () => {
    expect(assignCell(45.0, 9.0)).toEqual({ latIdx: 90, lonIdx: 18 });
    expect(assignCell(45.49999, 9.49999)).toEqual({ latIdx: 90, lonIdx: 18 });
    expect(assignCell(45.5, 9.5)).toEqual({ latIdx: 91, lonIdx: 19 });
    expect(assignCell(42.8725, -0.0035)).toEqual({ latIdx: 85, lonIdx: -1 });
    expect(assignCell(-90, -180)).toEqual({ latIdx: -180, lonIdx: -360 });
    expect(assignCell(90, 180)).toEqual({ latIdx: 179, lonIdx: 359 });

    expect(formatCellKey(85, -1)).toBe("85_-1");
    expect(parseCellKey("85_-1")).toEqual({ latIdx: 85, lonIdx: -1 });
    expect(cellBounds(91, 18)).toEqual({
      minLat: 45.5,
      maxLat: 46.0,
      minLon: 9.0,
      maxLon: 9.5,
    });
    expect(haversineKm(45.8165, 9.2768, 45.8165, 9.2768)).toBe(0);
  });

  it("handles antimeridian wrapping and polar-cap / high-latitude radius bounding", () => {
    // (0, 179.9) is ~11.12 km west of the antimeridian edge (-180) of cell 0_-360
    const antimeridianDist = minDistancePointToCellKm(
      0,
      179.9,
      cellBounds(0, -360)
    );
    expect(antimeridianDist).toBeGreaterThan(11);
    expect(antimeridianDist).toBeLessThan(11.3);
    expect(getCandidateCellKeys(0, 179.9, 25)).toContain("0_-360");

    // Polar cap: (89.8, 180) is ~77.8 km from (89.5, 0) across the North Pole
    const oppositePoleCell = assignCell(89.8, 180);
    const oppositePoleKey = formatCellKey(
      oppositePoleCell.latIdx,
      oppositePoleCell.lonIdx
    );
    expect(getCandidateCellKeys(89.5, 0, 100)).toContain(oppositePoleKey);

    // High latitude (71°N): verify every cell within 100 km is included
    const keys71N = new Set(getCandidateCellKeys(71, 25, 100));
    const centerCell = assignCell(71, 25);
    for (let dLat = -2; dLat <= 2; dLat++) {
      for (let dLon = -6; dLon <= 6; dLon++) {
        const latIdx = centerCell.latIdx + dLat;
        const lonIdx = centerCell.lonIdx + dLon;
        const dist = minDistancePointToCellKm(71, 25, cellBounds(latIdx, lonIdx));
        if (dist <= 100) {
          expect(keys71N.has(formatCellKey(latIdx, lonIdx))).toBe(true);
        }
      }
    }
  });

  it("checks Europe coverage and candidate cells across Lombardy, Girona, and New York", () => {
    const manifest = ManifestSchema.parse(
      JSON.parse(
        fs.readFileSync(path.join(FIXTURE_DIR, "manifest.json"), "utf-8")
      )
    );

    const lombardy = checkManifestCoverage(manifest, 45.83, 9.3, 25);
    expect(lombardy.inCoverageRegion).toBe(true);
    expect(lombardy.matchingBoxName).toBe("Continental Europe & Alps");
    expect(lombardy.overlappingCellKeys).toContain("91_18");
    expect(lombardy.hasLocalChunkData).toBe(true);

    const girona = checkManifestCoverage(manifest, 41.98, 2.82, 25);
    expect(girona.inCoverageRegion).toBe(true);
    expect(girona.hasLocalChunkData).toBe(false);

    const nyc = checkManifestCoverage(manifest, 40.71, -74.0, 25);
    expect(nyc.inCoverageRegion).toBe(false);
    expect(nyc.matchingBoxName).toBeNull();
    expect(nyc.overlappingCellKeys).toEqual([]);

    expect(getCandidateCellKeys(45.83, 9.3, 5)).toContain("91_18");
  });
});

describe("ClimbChunkLoader & getClimbDataBaseUrl", () => {
  it("requires NEXT_PUBLIC_CLIMB_DATA_URL in production and defaults to /api/climb-data in dev", () => {
    expect(
      getClimbDataBaseUrl({ nodeEnv: "development", nextPublicClimbDataUrl: "" })
    ).toBe("/api/climb-data");
    expect(
      getClimbDataBaseUrl({
        nodeEnv: "production",
        nextPublicClimbDataUrl: "https://cdn.wattclimb.app/",
      })
    ).toBe("https://cdn.wattclimb.app");
    expect(() =>
      getClimbDataBaseUrl({ nodeEnv: "production", nextPublicClimbDataUrl: "" })
    ).toThrow(/NEXT_PUBLIC_CLIMB_DATA_URL/);
  });

  it("loads raw gzipped chunks, caches subsequent reads, and filters by base-coordinate radius", async () => {
    const requestedUrls: string[] = [];
    const loader = new ClimbChunkLoader({
      baseUrl: "https://local.test/api/climb-data",
      fetcher: createFixtureFetch({
        onRequest: (url) => requestedUrls.push(url),
      }),
    });

    const first = await loader.loadClimbsInRadius({
      lat: 45.83,
      lon: 9.3,
      radiusKm: 25,
    });

    expect(first.manifest.buildId).toBe("fixture-v1");
    expect(first.coverage.inCoverageRegion).toBe(true);
    expect(first.loadedCellKeys).toContain("91_18");
    expect(first.climbs.length).toBeGreaterThanOrEqual(8);
    expect(
      first.climbs.every((entry) => entry.distanceKm <= 25)
    ).toBe(true);
    for (let i = 1; i < first.climbs.length; i++) {
      expect(first.climbs[i]!.distanceKm).toBeGreaterThanOrEqual(
        first.climbs[i - 1]!.distanceKm
      );
    }

    const requestCountAfterFirst = requestedUrls.length;
    const second = await loader.loadClimbsInRadius({
      lat: 45.83,
      lon: 9.3,
      radiusKm: 25,
    });
    expect(second.climbs).toHaveLength(first.climbs.length);
    expect(requestedUrls.length).toBe(requestCountAfterFirst);

    expect(await loader.loadChunk("0_0")).toBeNull();
  });

  it("also handles pre-decompressed JSON chunk responses (e.g. CDN auto-decompression)", async () => {
    const loader = new ClimbChunkLoader({
      baseUrl: "https://local.test/api/climb-data",
      fetcher: createFixtureFetch({ decompressChunks: true }),
    });

    const res = await loader.loadClimbsInRadius({
      lat: 46.53,
      lon: 10.58,
      radiusKm: 50,
    });
    expect(res.climbs.some((c) => c.climb.id.includes("stelvio"))).toBe(true);
  });
});
