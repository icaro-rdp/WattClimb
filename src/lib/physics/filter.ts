import { haversineKm, type ClimbWithDistance } from "@/lib/data";
import type { Climb } from "@/lib/schemas";
import type {
  AttributeFilter,
  AttributeSortBy,
  SpatialRadiusFilter,
} from "./types";

function isClimbWithDistance(
  item: Climb | ClimbWithDistance
): item is ClimbWithDistance {
  return "climb" in item && "distanceKm" in item;
}

/**
 * Normalizes raw Climb objects or ClimbWithDistance entries, computing Haversine
 * distances from `spatial` (inside the Web Worker) and filtering by `radiusKm`.
 */
export function normalizeClimbEntries(
  input: readonly (Climb | ClimbWithDistance)[],
  spatial?: SpatialRadiusFilter
): ClimbWithDistance[] {
  const seenIds = new Set<string>();
  const out: ClimbWithDistance[] = [];

  for (let i = 0; i < input.length; i++) {
    const item = input[i]!;
    const climb = isClimbWithDistance(item) ? item.climb : item;
    if (seenIds.has(climb.id)) continue;

    let distanceKm: number;
    if (spatial) {
      distanceKm = haversineKm(
        spatial.centerLat,
        spatial.centerLon,
        climb.baseLat,
        climb.baseLon
      );
      if (distanceKm > spatial.radiusKm) continue;
    } else if (isClimbWithDistance(item)) {
      distanceKm = item.distanceKm;
    } else {
      throw new Error(
        `SpatialRadiusFilter is required when evaluating raw Climb objects (missing distanceKm for ${climb.id})`
      );
    }

    seenIds.add(climb.id);
    out.push({ climb, distanceKm });
  }

  return out;
}

/**
 * Filters and sorts ClimbWithDistance (or raw Climb when `filter.spatial` is set)
 * entries for Attribute Search mode (US3).
 */
export function filterClimbsByAttributes(
  entries: readonly (Climb | ClimbWithDistance)[],
  filter: AttributeFilter = {},
  sortBy: AttributeSortBy = "closest"
): ClimbWithDistance[] {
  const normalized = normalizeClimbEntries(entries, filter.spatial);

  const filtered = normalized.filter((entry) => {
    const { climb, distanceKm } = entry;
    if (
      filter.surface &&
      filter.surface !== "any" &&
      climb.surface !== filter.surface
    ) {
      return false;
    }
    if (
      filter.maxDistanceKm !== undefined &&
      distanceKm > filter.maxDistanceKm
    ) {
      return false;
    }
    if (filter.minLengthM !== undefined && climb.lengthM < filter.minLengthM) {
      return false;
    }
    if (filter.maxLengthM !== undefined && climb.lengthM > filter.maxLengthM) {
      return false;
    }
    if (filter.minAvgGrade !== undefined && climb.avgGrade < filter.minAvgGrade) {
      return false;
    }
    if (filter.maxAvgGrade !== undefined && climb.avgGrade > filter.maxAvgGrade) {
      return false;
    }
    if (filter.minGainM !== undefined && climb.gainM < filter.minGainM) {
      return false;
    }
    if (filter.maxGainM !== undefined && climb.gainM > filter.maxGainM) {
      return false;
    }
    return true;
  });

  filtered.sort((a, b) => {
    if (sortBy === "longest") {
      return b.climb.lengthM - a.climb.lengthM || a.distanceKm - b.distanceKm;
    }
    if (sortBy === "steepest") {
      return b.climb.avgGrade - a.climb.avgGrade || a.distanceKm - b.distanceKm;
    }
    if (sortBy === "highest_gain") {
      return b.climb.gainM - a.climb.gainM || a.distanceKm - b.distanceKm;
    }
    return a.distanceKm - b.distanceKm || b.climb.gainM - a.climb.gainM;
  });

  return filtered;
}
