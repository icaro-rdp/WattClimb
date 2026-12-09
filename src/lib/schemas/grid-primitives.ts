export const CELL_SIZE_DEG = 0.5;
export const CELL_KEY_REGEX = /^-?[0-9]+_-?[0-9]+$/;

const CELL_KEY_CAPTURE_REGEX = /^(-?[0-9]+)_(-?[0-9]+)$/;

export function assertValidLatLon(lat: number, lon: number): void {
  if (!Number.isFinite(lat) || lat < -90 || lat > 90) {
    throw new RangeError(`Latitude out of [-90, 90] range: ${lat}`);
  }
  if (!Number.isFinite(lon) || lon < -180 || lon > 180) {
    throw new RangeError(`Longitude out of [-180, 180] range: ${lon}`);
  }
}

export function assertValidCellIndices(latIdx: number, lonIdx: number): void {
  if (!Number.isInteger(latIdx) || latIdx < -180 || latIdx > 179) {
    throw new RangeError(`latIdx out of [-180, 179] range: ${latIdx}`);
  }
  if (!Number.isInteger(lonIdx) || lonIdx < -360 || lonIdx > 359) {
    throw new RangeError(`lonIdx out of [-360, 359] range: ${lonIdx}`);
  }
}

export function assignCell(
  lat: number,
  lon: number
): { latIdx: number; lonIdx: number } {
  assertValidLatLon(lat, lon);
  return {
    latIdx: Math.min(179, Math.floor(lat / CELL_SIZE_DEG)),
    lonIdx: Math.min(359, Math.floor(lon / CELL_SIZE_DEG)),
  };
}

export function formatCellKey(latIdx: number, lonIdx: number): string {
  assertValidCellIndices(latIdx, lonIdx);
  return `${latIdx}_${lonIdx}`;
}

export function parseCellKey(key: string): { latIdx: number; lonIdx: number } {
  const match = CELL_KEY_CAPTURE_REGEX.exec(key);
  if (!match) {
    throw new Error(`Invalid cell key: ${key}`);
  }
  const latIdx = Number.parseInt(match[1] ?? "", 10);
  const lonIdx = Number.parseInt(match[2] ?? "", 10);
  assertValidCellIndices(latIdx, lonIdx);
  return { latIdx, lonIdx };
}

export function cellBounds(
  latIdx: number,
  lonIdx: number
): { minLat: number; maxLat: number; minLon: number; maxLon: number } {
  assertValidCellIndices(latIdx, lonIdx);
  return {
    minLat: latIdx * CELL_SIZE_DEG,
    maxLat: (latIdx + 1) * CELL_SIZE_DEG,
    minLon: lonIdx * CELL_SIZE_DEG,
    maxLon: (lonIdx + 1) * CELL_SIZE_DEG,
  };
}
