import type { BoundingBox, DatasetManifest } from "@/lib/schemas";
import {
  assertValidCellIndices,
  assertValidLatLon,
  assignCell,
  CELL_SIZE_DEG,
  cellBounds,
  formatCellKey,
  parseCellKey,
} from "@/lib/schemas/grid-primitives";

export {
  assertValidCellIndices,
  assertValidLatLon,
  assignCell,
  CELL_SIZE_DEG,
  cellBounds,
  formatCellKey,
  parseCellKey,
};

export const EARTH_RADIUS_KM = 6371.0088;
export const ALLOWED_RADII_KM = [5, 10, 25, 50, 100] as const;
export type SearchRadiusKm = (typeof ALLOWED_RADII_KM)[number];
export const DEFAULT_RADIUS_KM: SearchRadiusKm = 25;
export const MAX_RADIUS_KM = 100;

const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;

export function haversineKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  assertValidLatLon(lat1, lon1);
  assertValidLatLon(lat2, lon2);

  const phi1 = lat1 * DEG_TO_RAD;
  const phi2 = lat2 * DEG_TO_RAD;
  const dPhi = (lat2 - lat1) * DEG_TO_RAD;
  const dLambda = (lon2 - lon1) * DEG_TO_RAD;

  const sinDPhi = Math.sin(dPhi / 2);
  const sinDLambda = Math.sin(dLambda / 2);
  const a =
    sinDPhi * sinDPhi + Math.cos(phi1) * Math.cos(phi2) * sinDLambda * sinDLambda;

  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(a)));
}

export function minDistancePointToCellKm(
  lat: number,
  lon: number,
  bounds: BoundingBox
): number {
  assertValidLatLon(lat, lon);

  // Wrap longitude relative to bounds.minLon so antimeridian cells (±180°) clamp to the nearest edge.
  const offset = (((lon - bounds.minLon) % 360) + 360) % 360;
  const width = bounds.maxLon - bounds.minLon;
  let clampedLon: number;
  if (offset <= width) {
    clampedLon = lon;
  } else {
    clampedLon = offset - width <= 360 - offset ? bounds.maxLon : bounds.minLon;
  }

  // On a sphere, the closest latitude along meridian clampedLon satisfies tan(phi*) = tan(lat) / cos(dLon).
  const latRad = lat * DEG_TO_RAD;
  const dLonRad = (clampedLon - lon) * DEG_TO_RAD;
  const cosDLon = Math.cos(dLonRad);

  if (cosDLon <= 0) {
    return Math.min(
      haversineKm(lat, lon, bounds.minLat, clampedLon),
      haversineKm(lat, lon, bounds.maxLat, clampedLon)
    );
  }

  const optimalLatDeg =
    Math.atan2(Math.sin(latRad), Math.cos(latRad) * cosDLon) * RAD_TO_DEG;
  const clampedLat = Math.max(
    bounds.minLat,
    Math.min(bounds.maxLat, optimalLatDeg)
  );

  return haversineKm(lat, lon, clampedLat, clampedLon);
}

function wrapLonIndex(lonIdx: number): number {
  const totalLonCells = 720; // [-360, 359]
  const shifted = (((lonIdx + 360) % totalLonCells) + totalLonCells) % totalLonCells;
  return shifted - 360;
}

export function getCandidateCellKeys(
  centerLat: number,
  centerLon: number,
  radiusKm: number
): string[] {
  assertValidLatLon(centerLat, centerLon);
  if (!Number.isFinite(radiusKm) || radiusKm < 0 || radiusKm > MAX_RADIUS_KM) {
    throw new RangeError(
      `radiusKm must be within [0, ${MAX_RADIUS_KM}], got ${radiusKm}`
    );
  }

  const radDist = radiusKm / EARTH_RADIUS_KM;
  const centerLatRad = centerLat * DEG_TO_RAD;
  const minLatRad = centerLatRad - radDist;
  const maxLatRad = centerLatRad + radDist;

  const minLat = Math.max(-90, minLatRad * RAD_TO_DEG);
  const maxLat = Math.min(90, maxLatRad * RAD_TO_DEG);

  const minLatIdx = Math.min(179, Math.floor(minLat / CELL_SIZE_DEG));
  const maxLatIdx = Math.min(179, Math.floor(maxLat / CELL_SIZE_DEG));

  let minLonIdxUnwrapped: number;
  let maxLonIdxUnwrapped: number;

  if (minLatRad <= -Math.PI / 2 || maxLatRad >= Math.PI / 2) {
    minLonIdxUnwrapped = -360;
    maxLonIdxUnwrapped = 359;
  } else {
    const sinRatio = Math.sin(radDist) / Math.cos(centerLatRad);
    if (sinRatio >= 1) {
      minLonIdxUnwrapped = -360;
      maxLonIdxUnwrapped = 359;
    } else {
      const lonDeltaDeg = Math.asin(sinRatio) * RAD_TO_DEG;
      minLonIdxUnwrapped = Math.floor((centerLon - lonDeltaDeg) / CELL_SIZE_DEG);
      maxLonIdxUnwrapped = Math.floor((centerLon + lonDeltaDeg) / CELL_SIZE_DEG);
    }
  }

  const keys = new Set<string>();
  for (let latIdx = minLatIdx; latIdx <= maxLatIdx; latIdx++) {
    for (
      let rawLonIdx = minLonIdxUnwrapped;
      rawLonIdx <= maxLonIdxUnwrapped;
      rawLonIdx++
    ) {
      const lonIdx = wrapLonIndex(rawLonIdx);
      const bounds = cellBounds(latIdx, lonIdx);
      if (minDistancePointToCellKm(centerLat, centerLon, bounds) <= radiusKm + 0.01) {
        keys.add(formatCellKey(latIdx, lonIdx));
      }
    }
  }

  return Array.from(keys).sort();
}

export function isPointInBoundingBox(
  lat: number,
  lon: number,
  box: BoundingBox
): boolean {
  return (
    lat >= box.minLat &&
    lat <= box.maxLat &&
    lon >= box.minLon &&
    lon <= box.maxLon
  );
}

export interface CoverageCheckResult {
  inCoverageRegion: boolean;
  matchingBoxName: string | null;
  candidateCellKeys: string[];
  overlappingCellKeys: string[];
  hasLocalChunkData: boolean;
}

export function checkManifestCoverage(
  manifest: DatasetManifest,
  lat: number,
  lon: number,
  radiusKm: number = DEFAULT_RADIUS_KM
): CoverageCheckResult {
  assertValidLatLon(lat, lon);
  const matchingBox = manifest.coverage.boxes.find((box) =>
    isPointInBoundingBox(lat, lon, box)
  );
  const inBounds = isPointInBoundingBox(lat, lon, manifest.coverage.bounds);
  const inCoverageRegion = Boolean(matchingBox) && inBounds;

  const candidateCellKeys = getCandidateCellKeys(lat, lon, radiusKm);
  const overlappingCellKeys = candidateCellKeys.filter(
    (key) => Object.prototype.hasOwnProperty.call(manifest.cells, key)
  );

  return {
    inCoverageRegion,
    matchingBoxName: matchingBox?.name ?? null,
    candidateCellKeys,
    overlappingCellKeys,
    hasLocalChunkData: overlappingCellKeys.length > 0,
  };
}
