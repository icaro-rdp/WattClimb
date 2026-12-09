export type UnitSystem = "metric" | "imperial";

export const UNITS_STORAGE_KEY = "wattclimb:units";
export const KM_TO_MI = 0.6213711922;
export const M_TO_FT = 3.280839895;

export function detectDefaultUnitSystem(
  languages?: readonly string[] | string | null
): UnitSystem {
  if (!languages) {
    return "metric";
  }

  const list = typeof languages === "string" ? [languages] : languages;
  for (const raw of list) {
    const normalized = raw.trim().replaceAll("_", "-").toLowerCase();
    if (!normalized) continue;
    if (normalized === "en-us" || normalized.startsWith("en-us-")) {
      return "imperial";
    }
    return "metric";
  }

  return "metric";
}

export function formatDistanceKm(
  km: number,
  unitSystem: UnitSystem,
  decimals = 1
): string {
  if (unitSystem === "imperial") {
    return `${(km * KM_TO_MI).toFixed(decimals)} mi`;
  }
  return `${km.toFixed(decimals)} km`;
}

export function formatRadiusKm(km: number, unitSystem: UnitSystem): string {
  if (unitSystem === "imperial") {
    return `${Math.round(km * KM_TO_MI)} mi`;
  }
  return `${km} km`;
}

export function formatElevationM(
  meters: number,
  unitSystem: UnitSystem
): string {
  if (unitSystem === "imperial") {
    return `${Math.round(meters * M_TO_FT)} ft`;
  }
  return `${Math.round(meters)} m`;
}

export function formatHighAltitudeThreshold(
  unitSystem: UnitSystem,
  locale: "en" | "it"
): string {
  if (unitSystem === "imperial") {
    return locale === "it" ? "> 4.920 ft" : "> 4,920 ft";
  }
  return locale === "it" ? "> 1.500 m" : "> 1,500 m";
}
