export type UnitSystem = "metric" | "imperial";

export const UNITS_STORAGE_KEY = "wattclimb:units";
export const KM_TO_MI = 0.6213711922;
export const M_TO_FT = 3.280839895;
export const KG_TO_LB = 2.2046226218;
export const CM_TO_IN = 0.3937007874;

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

export function kgToLb(kg: number): number {
  return kg * KG_TO_LB;
}

export function lbToKg(lb: number): number {
  return lb / KG_TO_LB;
}

export function cmToIn(cm: number): number {
  return cm * CM_TO_IN;
}

export function inToCm(inches: number): number {
  return inches / CM_TO_IN;
}

export function cmToFtIn(cm: number): { feet: number; inches: number } {
  const totalInches = Math.round(cmToIn(cm));
  const feet = Math.floor(totalInches / 12);
  const inches = totalInches % 12;
  return { feet, inches };
}

export function ftInToCm(feet: number, inches: number): number {
  return inToCm(feet * 12 + inches);
}

export function cToF(celsius: number): number {
  return (celsius * 9) / 5 + 32;
}

export function fToC(fahrenheit: number): number {
  return ((fahrenheit - 32) * 5) / 9;
}

export function formatWeightKg(
  kg: number,
  unitSystem: UnitSystem,
  decimals = 1
): string {
  if (unitSystem === "imperial") {
    return `${kgToLb(kg).toFixed(decimals)} lb`;
  }
  return `${kg.toFixed(decimals)} kg`;
}

export function formatSpeedKmh(
  kmh: number,
  unitSystem: UnitSystem,
  decimals = 1
): string {
  if (unitSystem === "imperial") {
    return `${(kmh * KM_TO_MI).toFixed(decimals)} mph`;
  }
  return `${kmh.toFixed(decimals)} km/h`;
}

export function formatTemperatureC(
  celsius: number,
  unitSystem: UnitSystem,
  decimals = 0
): string {
  if (unitSystem === "imperial") {
    return `${cToF(celsius).toFixed(decimals)} °F`;
  }
  return `${celsius.toFixed(decimals)} °C`;
}
