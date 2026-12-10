import { z } from "zod";
import {
  TIRE_CIRCUMFERENCE_PRESETS,
  type ClimbingPosture,
  type RiderPhysicsInput,
  type SurfaceFilter,
  type TireSizePreset,
} from "@/lib/physics";
import type { UnitSystem } from "@/lib/units";

export const RIDER_PROFILE_SCHEMA_VERSION = 1 as const;
export const RIDER_PROFILE_STORAGE_KEY = "wattclimb:rider-profile";

export const RIDER_PROFILE_BOUNDS = {
  weightKg: { min: 30, max: 200 },
  heightCm: { min: 120, max: 230 },
  bikeWeightKg: { min: 4, max: 35 },
  ftpW: { min: 50, max: 600 },
  minCadenceRpm: { min: 40, max: 100, default: 70 },
  lowestChainringT: { min: 22, max: 60, default: 34 },
  largestCogT: { min: 10, max: 54, default: 30 },
  wheelCircumferenceM: { min: 1.5, max: 2.8, default: 2.136 },
  ambientTempC: { min: -15, max: 50 },
} as const;

export const SURFACE_PREFERENCE_VALUES = [
  "paved",
  "cobbles",
  "gravel",
  "any",
] as const;

export const POSTURE_VALUES = ["tops", "hoods", "drops"] as const;

export const BIKE_TYPE_VALUES = ["road", "gravel", "mtb"] as const;
export type BikeType = (typeof BIKE_TYPE_VALUES)[number];

export const WHEEL_DIAMETER_VALUES = [
  "700c",
  "650b",
  "650c",
  "26",
  "27.5",
  "29",
  "32",
] as const;
export type WheelDiameter = (typeof WHEEL_DIAMETER_VALUES)[number];

export const WHEEL_DIAMETER_LABELS: Record<WheelDiameter, string> = {
  "700c": "700c",
  "650b": "650b",
  "650c": "650c",
  "26": '26"',
  "27.5": '27.5"',
  "29": '29"',
  "32": '32"',
};

export const TIRE_PRESET_VALUES = [
  "700x23c",
  "700x25c",
  "700x28c",
  "700x30c",
  "700x32c",
  "700x35c",
  "700x38c",
  "700x40c",
  "700x42c",
  "700x45c",
  "700x48c",
  "700x50c",
  "650bx38",
  "650bx42",
  "650bx47",
  "650bx50",
  "650bx53",
  "650cx23",
  "650cx25",
  "650cx28",
  "29x2.0",
  "29x2.1",
  "29x2.25",
  "29x2.35",
  "29x2.4",
  "29x2.6",
  "32x2.25",
  "32x2.4",
  "32x2.6",
  "27.5x2.1",
  "27.5x2.25",
  "27.5x2.35",
  "27.5x2.4",
  "27.5x2.6",
  "26x1.95",
  "26x2.1",
  "26x2.25",
  "26x2.4",
  "custom",
] as const;

export type TirePresetId = (typeof TIRE_PRESET_VALUES)[number];
export type KnownTirePresetId = Exclude<TirePresetId, "custom">;

export interface TireCatalogEntry {
  id: KnownTirePresetId;
  label: string;
  shortLabel: string;
  wheelDiameter: WheelDiameter;
  bikeTypes: readonly BikeType[];
  circumferenceM: number;
}

export const TIRE_CATALOG: readonly TireCatalogEntry[] = [
  {
    id: "700x23c",
    label: "700x23c",
    shortLabel: "23c",
    wheelDiameter: "700c",
    bikeTypes: ["road"],
    circumferenceM: 2.096,
  },
  {
    id: "700x25c",
    label: "700x25c",
    shortLabel: "25c",
    wheelDiameter: "700c",
    bikeTypes: ["road"],
    circumferenceM: TIRE_CIRCUMFERENCE_PRESETS["700x25c"],
  },
  {
    id: "700x28c",
    label: "700x28c",
    shortLabel: "28c",
    wheelDiameter: "700c",
    bikeTypes: ["road"],
    circumferenceM: TIRE_CIRCUMFERENCE_PRESETS["700x28c"],
  },
  {
    id: "700x30c",
    label: "700x30c",
    shortLabel: "30c",
    wheelDiameter: "700c",
    bikeTypes: ["road"],
    circumferenceM: TIRE_CIRCUMFERENCE_PRESETS["700x30c"],
  },
  {
    id: "700x32c",
    label: "700x32c",
    shortLabel: "32c",
    wheelDiameter: "700c",
    bikeTypes: ["road", "gravel"],
    circumferenceM: TIRE_CIRCUMFERENCE_PRESETS["700x32c"],
  },
  {
    id: "700x35c",
    label: "700x35c",
    shortLabel: "35c",
    wheelDiameter: "700c",
    bikeTypes: ["road", "gravel"],
    circumferenceM: 2.168,
  },
  {
    id: "700x38c",
    label: "700x38c",
    shortLabel: "38c",
    wheelDiameter: "700c",
    bikeTypes: ["gravel"],
    circumferenceM: TIRE_CIRCUMFERENCE_PRESETS["700x38c"],
  },
  {
    id: "700x40c",
    label: "700x40c",
    shortLabel: "40c",
    wheelDiameter: "700c",
    bikeTypes: ["gravel"],
    circumferenceM: TIRE_CIRCUMFERENCE_PRESETS["700x40c"],
  },
  {
    id: "700x42c",
    label: "700x42c",
    shortLabel: "42c",
    wheelDiameter: "700c",
    bikeTypes: ["gravel"],
    circumferenceM: 2.215,
  },
  {
    id: "700x45c",
    label: "700x45c",
    shortLabel: "45c",
    wheelDiameter: "700c",
    bikeTypes: ["gravel"],
    circumferenceM: TIRE_CIRCUMFERENCE_PRESETS["700x45c"],
  },
  {
    id: "700x48c",
    label: "700x48c",
    shortLabel: "48c",
    wheelDiameter: "700c",
    bikeTypes: ["gravel"],
    circumferenceM: 2.26,
  },
  {
    id: "700x50c",
    label: "700x50c",
    shortLabel: "50c",
    wheelDiameter: "700c",
    bikeTypes: ["gravel"],
    circumferenceM: 2.275,
  },
  {
    id: "650bx38",
    label: "650bx38",
    shortLabel: "38 mm",
    wheelDiameter: "650b",
    bikeTypes: ["road", "gravel"],
    circumferenceM: 2.055,
  },
  {
    id: "650bx42",
    label: "650bx42",
    shortLabel: "42 mm",
    wheelDiameter: "650b",
    bikeTypes: ["road", "gravel"],
    circumferenceM: 2.075,
  },
  {
    id: "650bx47",
    label: "650bx47",
    shortLabel: "47 mm",
    wheelDiameter: "650b",
    bikeTypes: ["road", "gravel"],
    circumferenceM: 2.105,
  },
  {
    id: "650bx50",
    label: "650bx50",
    shortLabel: "50 mm",
    wheelDiameter: "650b",
    bikeTypes: ["gravel"],
    circumferenceM: 2.125,
  },
  {
    id: "650bx53",
    label: "650bx53",
    shortLabel: "53 mm",
    wheelDiameter: "650b",
    bikeTypes: ["gravel"],
    circumferenceM: 2.145,
  },
  {
    id: "650cx23",
    label: "650cx23",
    shortLabel: "23c",
    wheelDiameter: "650c",
    bikeTypes: ["road"],
    circumferenceM: 1.938,
  },
  {
    id: "650cx25",
    label: "650cx25",
    shortLabel: "25c",
    wheelDiameter: "650c",
    bikeTypes: ["road"],
    circumferenceM: 1.952,
  },
  {
    id: "650cx28",
    label: "650cx28",
    shortLabel: "28c",
    wheelDiameter: "650c",
    bikeTypes: ["road"],
    circumferenceM: 1.97,
  },
  {
    id: "29x2.0",
    label: '29x2.0"',
    shortLabel: '2.0"',
    wheelDiameter: "29",
    bikeTypes: ["gravel", "mtb"],
    circumferenceM: 2.255,
  },
  {
    id: "29x2.1",
    label: '29x2.1"',
    shortLabel: '2.1"',
    wheelDiameter: "29",
    bikeTypes: ["gravel", "mtb"],
    circumferenceM: 2.268,
  },
  {
    id: "29x2.25",
    label: '29x2.25"',
    shortLabel: '2.25"',
    wheelDiameter: "29",
    bikeTypes: ["gravel", "mtb"],
    circumferenceM: 2.288,
  },
  {
    id: "29x2.35",
    label: '29x2.35"',
    shortLabel: '2.35"',
    wheelDiameter: "29",
    bikeTypes: ["mtb"],
    circumferenceM: 2.305,
  },
  {
    id: "29x2.4",
    label: '29x2.4"',
    shortLabel: '2.4"',
    wheelDiameter: "29",
    bikeTypes: ["mtb"],
    circumferenceM: 2.318,
  },
  {
    id: "29x2.6",
    label: '29x2.6"',
    shortLabel: '2.6"',
    wheelDiameter: "29",
    bikeTypes: ["mtb"],
    circumferenceM: 2.355,
  },
  {
    id: "27.5x2.1",
    label: '27.5x2.1"',
    shortLabel: '2.1"',
    wheelDiameter: "27.5",
    bikeTypes: ["mtb"],
    circumferenceM: 2.16,
  },
  {
    id: "27.5x2.25",
    label: '27.5x2.25"',
    shortLabel: '2.25"',
    wheelDiameter: "27.5",
    bikeTypes: ["mtb"],
    circumferenceM: 2.182,
  },
  {
    id: "27.5x2.35",
    label: '27.5x2.35"',
    shortLabel: '2.35"',
    wheelDiameter: "27.5",
    bikeTypes: ["mtb"],
    circumferenceM: 2.198,
  },
  {
    id: "27.5x2.4",
    label: '27.5x2.4"',
    shortLabel: '2.4"',
    wheelDiameter: "27.5",
    bikeTypes: ["mtb"],
    circumferenceM: 2.21,
  },
  {
    id: "27.5x2.6",
    label: '27.5x2.6"',
    shortLabel: '2.6"',
    wheelDiameter: "27.5",
    bikeTypes: ["mtb"],
    circumferenceM: 2.245,
  },
  {
    id: "26x1.95",
    label: '26x1.95"',
    shortLabel: '1.95"',
    wheelDiameter: "26",
    bikeTypes: ["mtb"],
    circumferenceM: 2.05,
  },
  {
    id: "26x2.1",
    label: '26x2.1"',
    shortLabel: '2.1"',
    wheelDiameter: "26",
    bikeTypes: ["mtb"],
    circumferenceM: 2.068,
  },
  {
    id: "26x2.25",
    label: '26x2.25"',
    shortLabel: '2.25"',
    wheelDiameter: "26",
    bikeTypes: ["mtb"],
    circumferenceM: 2.095,
  },
  {
    id: "26x2.4",
    label: '26x2.4"',
    shortLabel: '2.4"',
    wheelDiameter: "26",
    bikeTypes: ["mtb"],
    circumferenceM: 2.12,
  },
  {
    id: "32x2.25",
    label: '32x2.25"',
    shortLabel: '2.25"',
    wheelDiameter: "32",
    bikeTypes: ["mtb"],
    circumferenceM: 2.5,
  },
  {
    id: "32x2.4",
    label: '32x2.4"',
    shortLabel: '2.4"',
    wheelDiameter: "32",
    bikeTypes: ["mtb"],
    circumferenceM: 2.525,
  },
  {
    id: "32x2.6",
    label: '32x2.6"',
    shortLabel: '2.6"',
    wheelDiameter: "32",
    bikeTypes: ["mtb"],
    circumferenceM: 2.555,
  },
];

export interface DrivetrainPreset<T extends string = string> {
  id: T;
  label: string;
  teeth: number;
}

export interface BikeTypeConfig {
  defaults: {
    lowestChainringT: number;
    largestCogT: number;
    tireSize: KnownTirePresetId;
    wheelCircumferenceM: number;
  };
  frontPresets: readonly DrivetrainPreset[];
  rearPresets: readonly DrivetrainPreset[];
  wheelDiameters: readonly WheelDiameter[];
}

export const BIKE_TYPE_CONFIG: Record<BikeType, BikeTypeConfig> = {
  road: {
    defaults: {
      lowestChainringT: 34,
      largestCogT: 30,
      tireSize: "700x28c",
      wheelCircumferenceM: 2.136,
    },
    frontPresets: [
      { id: "50/34", label: "50/34", teeth: 34 },
      { id: "52/36", label: "52/36", teeth: 36 },
      { id: "53/39", label: "53/39", teeth: 39 },
      { id: "54/40", label: "54/40", teeth: 40 },
      { id: "48/35", label: "48/35", teeth: 35 },
      { id: "46/33", label: "46/33", teeth: 33 },
      { id: "46/30", label: "46/30", teeth: 30 },
    ],
    rearPresets: [
      { id: "11-25", label: "11-25", teeth: 25 },
      { id: "11-28", label: "11-28", teeth: 28 },
      { id: "11-30", label: "11-30", teeth: 30 },
      { id: "11-32", label: "11-32", teeth: 32 },
      { id: "10-33", label: "10-33", teeth: 33 },
      { id: "11-34", label: "11-34", teeth: 34 },
      { id: "10-36", label: "10-36", teeth: 36 },
    ],
    wheelDiameters: ["700c", "650b", "650c"],
  },
  gravel: {
    defaults: {
      lowestChainringT: 40,
      largestCogT: 44,
      tireSize: "700x40c",
      wheelCircumferenceM: 2.2,
    },
    frontPresets: [
      { id: "38t-1x", label: "38T 1x", teeth: 38 },
      { id: "40t-1x", label: "40T 1x", teeth: 40 },
      { id: "42t-1x", label: "42T 1x", teeth: 42 },
      { id: "44t-1x", label: "44T 1x", teeth: 44 },
      { id: "48/31", label: "48/31", teeth: 31 },
      { id: "46/30", label: "46/30", teeth: 30 },
      { id: "44/28", label: "44/28", teeth: 28 },
    ],
    rearPresets: [
      { id: "11-34", label: "11-34", teeth: 34 },
      { id: "10-36", label: "10-36", teeth: 36 },
      { id: "11-40", label: "11-40", teeth: 40 },
      { id: "11-42", label: "11-42", teeth: 42 },
      { id: "10-44", label: "10-44", teeth: 44 },
      { id: "10-46", label: "10-46", teeth: 46 },
      { id: "10-50", label: "10-50", teeth: 50 },
      { id: "10-52", label: "10-52", teeth: 52 },
    ],
    wheelDiameters: ["700c", "650b", "29"],
  },
  mtb: {
    defaults: {
      lowestChainringT: 32,
      largestCogT: 52,
      tireSize: "29x2.25",
      wheelCircumferenceM: 2.288,
    },
    frontPresets: [
      { id: "36/26", label: "36/26", teeth: 26 },
      { id: "28t", label: "28T", teeth: 28 },
      { id: "30t", label: "30T", teeth: 30 },
      { id: "32t", label: "32T", teeth: 32 },
      { id: "34t", label: "34T", teeth: 34 },
      { id: "36t", label: "36T", teeth: 36 },
      { id: "38t", label: "38T", teeth: 38 },
    ],
    rearPresets: [
      { id: "11-42", label: "11-42", teeth: 42 },
      { id: "10-45", label: "10-45", teeth: 45 },
      { id: "11-46", label: "11-46", teeth: 46 },
      { id: "10-50", label: "10-50", teeth: 50 },
      { id: "10-51", label: "10-51", teeth: 51 },
      { id: "10-52", label: "10-52", teeth: 52 },
    ],
    wheelDiameters: ["26", "27.5", "29", "32"],
  },
};

export const FRONT_CHAINRING_PRESETS = BIKE_TYPE_CONFIG.road.frontPresets;
export const REAR_CASSETTE_PRESETS = BIKE_TYPE_CONFIG.road.rearPresets;

export const GearingSetupSchema = z
  .object({
    bikeType: z.enum(BIKE_TYPE_VALUES).default("road"),
    lowestChainringT: z
      .number()
      .int()
      .min(RIDER_PROFILE_BOUNDS.lowestChainringT.min)
      .max(RIDER_PROFILE_BOUNDS.lowestChainringT.max),
    largestCogT: z
      .number()
      .int()
      .min(RIDER_PROFILE_BOUNDS.largestCogT.min)
      .max(RIDER_PROFILE_BOUNDS.largestCogT.max),
    tireSize: z.enum(TIRE_PRESET_VALUES),
    wheelCircumferenceM: z
      .number()
      .min(RIDER_PROFILE_BOUNDS.wheelCircumferenceM.min)
      .max(RIDER_PROFILE_BOUNDS.wheelCircumferenceM.max),
    customChainring: z.boolean().default(false),
    customCog: z.boolean().default(false),
  })
  .strict();

export type RiderGearingProfile = z.infer<typeof GearingSetupSchema>;

export const RiderProfileSchema = z
  .object({
    schemaVersion: z.literal(RIDER_PROFILE_SCHEMA_VERSION),
    weightKg: z
      .number()
      .min(RIDER_PROFILE_BOUNDS.weightKg.min)
      .max(RIDER_PROFILE_BOUNDS.weightKg.max)
      .nullable(),
    heightCm: z
      .number()
      .min(RIDER_PROFILE_BOUNDS.heightCm.min)
      .max(RIDER_PROFILE_BOUNDS.heightCm.max)
      .nullable(),
    bikeWeightKg: z
      .number()
      .min(RIDER_PROFILE_BOUNDS.bikeWeightKg.min)
      .max(RIDER_PROFILE_BOUNDS.bikeWeightKg.max)
      .nullable(),
    ftpW: z
      .number()
      .min(RIDER_PROFILE_BOUNDS.ftpW.min)
      .max(RIDER_PROFILE_BOUNDS.ftpW.max)
      .nullable(),
    minCadenceRpm: z
      .number()
      .int()
      .min(RIDER_PROFILE_BOUNDS.minCadenceRpm.min)
      .max(RIDER_PROFILE_BOUNDS.minCadenceRpm.max),
    defaultSurface: z.enum(SURFACE_PREFERENCE_VALUES),
    includeUnverifiedSurface: z.boolean(),
    unitSystem: z.enum(["metric", "imperial"]),
    gearing: GearingSetupSchema,
    posture: z.enum(POSTURE_VALUES),
    ambientTempC: z
      .number()
      .min(RIDER_PROFILE_BOUNDS.ambientTempC.min)
      .max(RIDER_PROFILE_BOUNDS.ambientTempC.max)
      .nullable(),
    updatedAt: z.string().optional(),
  })
  .strict();

export type RiderProfile = z.infer<typeof RiderProfileSchema>;

export type BiometricFieldKey =
  | "weightKg"
  | "heightCm"
  | "bikeWeightKg"
  | "ftpW";

export interface CompleteRiderProfile extends RiderProfile {
  weightKg: number;
  heightCm: number;
  bikeWeightKg: number;
  ftpW: number;
}

export function createDefaultRiderProfile(
  unitSystem: UnitSystem = "metric"
): RiderProfile {
  return {
    schemaVersion: RIDER_PROFILE_SCHEMA_VERSION,
    weightKg: null,
    heightCm: null,
    bikeWeightKg: null,
    ftpW: null,
    minCadenceRpm: RIDER_PROFILE_BOUNDS.minCadenceRpm.default,
    defaultSurface: "paved",
    includeUnverifiedSurface: true,
    unitSystem,
    gearing: {
      bikeType: "road",
      ...BIKE_TYPE_CONFIG.road.defaults,
      customChainring: false,
      customCog: false,
    },
    posture: "tops",
    ambientTempC: null,
  };
}

export function parseRiderProfile(raw: unknown): RiderProfile | null {
  const result = RiderProfileSchema.safeParse(raw);
  if (!result.success) {
    return null;
  }
  return result.data;
}

export function isRiderBiometricsComplete(profile: RiderProfile): boolean {
  return (
    profile.weightKg !== null &&
    profile.heightCm !== null &&
    profile.ftpW !== null
  );
}

export function isBikeBiometricsComplete(profile: RiderProfile): boolean {
  return profile.bikeWeightKg !== null;
}

export function isRiderProfileComplete(
  profile: RiderProfile
): profile is CompleteRiderProfile {
  return (
    isRiderBiometricsComplete(profile) && isBikeBiometricsComplete(profile)
  );
}

export function getMissingBiometrics(
  profile: RiderProfile
): BiometricFieldKey[] {
  const missing: BiometricFieldKey[] = [];
  if (profile.weightKg === null) missing.push("weightKg");
  if (profile.heightCm === null) missing.push("heightCm");
  if (profile.bikeWeightKg === null) missing.push("bikeWeightKg");
  if (profile.ftpW === null) missing.push("ftpW");
  return missing;
}

export function areProfilesSemanticallyEqual(
  a: RiderProfile,
  b: RiderProfile
): boolean {
  return (
    a.schemaVersion === b.schemaVersion &&
    a.weightKg === b.weightKg &&
    a.heightCm === b.heightCm &&
    a.bikeWeightKg === b.bikeWeightKg &&
    a.ftpW === b.ftpW &&
    a.minCadenceRpm === b.minCadenceRpm &&
    a.defaultSurface === b.defaultSurface &&
    a.includeUnverifiedSurface === b.includeUnverifiedSurface &&
    a.unitSystem === b.unitSystem &&
    a.gearing.bikeType === b.gearing.bikeType &&
    a.gearing.lowestChainringT === b.gearing.lowestChainringT &&
    a.gearing.largestCogT === b.gearing.largestCogT &&
    a.gearing.tireSize === b.gearing.tireSize &&
    a.gearing.wheelCircumferenceM === b.gearing.wheelCircumferenceM &&
    a.gearing.customChainring === b.gearing.customChainring &&
    a.gearing.customCog === b.gearing.customCog &&
    a.posture === b.posture &&
    a.ambientTempC === b.ambientTempC
  );
}

/**
 * True when a Rider Profile differs from a clean default profile in any field
 * other than locale-detected unitSystem.
 */
export function hasAnyProfileData(profile: RiderProfile): boolean {
  const defaults = createDefaultRiderProfile(profile.unitSystem);
  return !areProfilesSemanticallyEqual(profile, defaults);
}

export function toRiderPhysicsInput(
  profile: CompleteRiderProfile
): RiderPhysicsInput {
  return {
    weightKg: profile.weightKg,
    heightCm: profile.heightCm,
    bikeWeightKg: profile.bikeWeightKg,
    minCadenceRpm: profile.minCadenceRpm,
    gearing: {
      lowestChainringT: profile.gearing.lowestChainringT,
      largestCogT: profile.gearing.largestCogT,
      wheelCircumferenceM: profile.gearing.wheelCircumferenceM,
    },
    posture: profile.posture as ClimbingPosture,
    ambientTempC: profile.ambientTempC,
  };
}

export function findTireEntry(tireSize: TirePresetId): TireCatalogEntry | null {
  if (tireSize === "custom") {
    return null;
  }
  return TIRE_CATALOG.find((entry) => entry.id === tireSize) ?? null;
}

export function getTiresForWheel(
  wheelDiameter: WheelDiameter,
  bikeType?: BikeType
): TireCatalogEntry[] {
  const matching = TIRE_CATALOG.filter(
    (entry) =>
      entry.wheelDiameter === wheelDiameter &&
      (!bikeType || entry.bikeTypes.includes(bikeType))
  );
  if (matching.length > 0) {
    return matching;
  }
  return TIRE_CATALOG.filter((entry) => entry.wheelDiameter === wheelDiameter);
}

export function resolveWheelCircumference(
  tireSize: TirePresetId,
  fallbackM: number
): number {
  const entry = findTireEntry(tireSize);
  return entry ? entry.circumferenceM : fallbackM;
}

export type { SurfaceFilter, TireSizePreset };
