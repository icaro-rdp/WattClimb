import type { Climb, ClimbSurface } from "@/lib/schemas";

export const STEP_M = 25;
export const GRAVITY = 9.80665;
export const DRIVETRAIN_ETA = 0.977;
export const WHEEL_DRAG_FW = 0.0044;
export const BEARING_A = 0.091;
export const BEARING_B = 0.0087;
export const MAX_DIP_SPEED_MS = 16.7;
export const MIN_SOLVED_SPEED_MS = 0.3;
export const HIGH_ALTITUDE_THRESHOLD_M = 1500;
export const ALTITUDE_POWER_DROP_PCT_PER_1000M = 5;
export const BRIEF_DIP_DISCLOSURE_THRESHOLD_M = 5;
export const CADENCE_COMFORT_MARGIN_RPM = 5;
export const ROLLING_CADENCE_WINDOW_M = 100;

export type ClimbingPosture = "tops" | "hoods" | "drops";

export const POSTURE_MULTIPLIERS: Record<ClimbingPosture, number> = {
  tops: 1.15,
  hoods: 1.0,
  drops: 0.9,
} as const;

export const TIRE_CIRCUMFERENCE_PRESETS = {
  "700x25c": 2.105,
  "700x28c": 2.136,
  "700x30c": 2.146,
  "700x32c": 2.155,
  "700x38c": 2.18,
  "700x40c": 2.2,
  "700x45c": 2.242,
} as const;

export type TireSizePreset = keyof typeof TIRE_CIRCUMFERENCE_PRESETS;

export interface GearingSetup {
  lowestChainringT: number;
  largestCogT: number;
  wheelCircumferenceM: number;
}

export function getLowestGearRatio(gearing: GearingSetup): number {
  if (
    !Number.isFinite(gearing.lowestChainringT) ||
    gearing.lowestChainringT <= 0
  ) {
    throw new RangeError(
      `lowestChainringT must be > 0, got ${gearing.lowestChainringT}`
    );
  }
  if (!Number.isFinite(gearing.largestCogT) || gearing.largestCogT <= 0) {
    throw new RangeError(
      `largestCogT must be > 0, got ${gearing.largestCogT}`
    );
  }
  return gearing.lowestChainringT / gearing.largestCogT;
}

export interface RiderPhysicsInput {
  weightKg: number;
  heightCm: number;
  bikeWeightKg: number;
  minCadenceRpm: number;
  gearing: GearingSetup;
  posture: ClimbingPosture;
  ambientTempC?: number | null;
}

export interface TargetEffort {
  powerLowW: number;
  powerHighW: number;
  durationMin: number;
}

export type EffortWindowType =
  | "full"
  | "full_near_match"
  | "from_base"
  | "mid_climb"
  | "cadence_limited"
  | "too_short"
  | "too_long";

export type EvaluationStatus =
  | "matched"
  | "cadence_limited"
  | "too_short"
  | "too_long";

export type MatchScoreTier = "excellent" | "good" | "fair" | "marginal";

export interface MatchScoreBreakdown {
  executability: number;
  cadenceFit: number;
  steadiness: number;
  surface: number;
}

export interface MatchScore {
  total: number;
  tier: MatchScoreTier;
  breakdown: MatchScoreBreakdown;
}

export interface EffortWindowStats {
  startSeg: number;
  endSeg: number;
  endFrac: number;
  startDistM: number;
  endDistM: number;
  lengthM: number;
  startElevM: number;
  endElevM: number;
  maxElevM: number;
  elevGainM: number;
  elevLossM: number;
  timeMidS: number;
  timeLowS: number;
  timeHighS: number;
  vam: number;
  avgSpeedKmh: number;
  avgRpmLow: number;
  avgRpmMid: number;
  avgRpmHigh: number;
  minRolling100mRpmLow: number;
  minRolling100mRpmMid: number;
  minRolling100mRpmHigh: number;
  comfortShare: number;
  gradeStdDevPct: number;
}

export interface SteepestPitchAnalysis {
  steepest100mStartM: number;
  steepest100mEndM: number;
  steepest100mGradePct: number;
  steepest100mSpeedKmh: number;
  steepest100mRpm: number;
  steepest1kmStartM: number;
  steepest1kmEndM: number;
  steepest1kmGradePct: number;
  steepest1kmSpeedKmh: number;
  steepest1kmRpm: number;
  requiredCogT: number;
  requiredPowerW: number;
  deltaPowerW: number;
  isCadenceFeasible: boolean;
}

export type AltitudeAdvisory =
  | {
      scope: "window";
      maxElevM: number;
      estimatedPowerDropPct: number;
    }
  | {
      scope: "summit_only";
      summitElevM: number;
      windowMaxElevM: number;
      estimatedPowerDropPct: 0;
    };

export type ChipTone = "info" | "warn" | "bad" | "normal";

export type ReasonChip =
  | { kind: "window_full"; tone: "info"; text: string }
  | {
      kind: "window_near_match";
      tone: "warn";
      text: string;
      shortByS: number;
    }
  | {
      kind: "window_from_base";
      tone: "info";
      text: string;
      endDistKm: number;
    }
  | {
      kind: "window_mid_climb";
      tone: "info";
      text: string;
      startDistKm: number;
      endDistKm: number;
    }
  | { kind: "cadence_limited"; tone: "bad"; text: string; minRpm: number }
  | { kind: "too_short"; tone: "bad"; text: string; totalTimeS: number }
  | { kind: "too_long"; tone: "bad"; text: string; totalTimeS: number }
  | { kind: "surface_paved"; tone: "normal"; text: string }
  | { kind: "surface_paved_unverified"; tone: "warn"; text: string }
  | {
      kind: "surface_gravel";
      tone: "warn";
      text: string;
      inferred: boolean;
    }
  | {
      kind: "surface_cobbles";
      tone: "warn";
      text: string;
      inferred: boolean;
    }
  | { kind: "brief_dip"; tone: "warn"; text: string; lossM: number }
  | {
      kind: "high_altitude_window";
      tone: "info";
      text: string;
      maxElevM: number;
      estimatedPowerDropPct: number;
    }
  | {
      kind: "high_altitude_summit_only";
      tone: "normal";
      text: string;
      summitElevM: number;
    };

export interface SegmentEvaluationSeries {
  distM: Float32Array;
  elevM: Float32Array;
  gradePct: Float32Array;
  speedMidKmh: Float32Array;
  rpmLow: Float32Array;
  rpmMid: Float32Array;
  rpmHigh: Float32Array;
  feasible: Uint8Array;
}

export interface ClimbEffortEvaluation {
  climbId: string;
  climb: Climb;
  distanceKm?: number;
  status: EvaluationStatus;
  cadenceLimited: boolean;
  windowType: EffortWindowType;
  window: EffortWindowStats;
  score: MatchScore;
  steepest: SteepestPitchAnalysis;
  altitudeAdvisory: AltitudeAdvisory | null;
  briefDipM: number;
  chips: ReasonChip[];
  powerLowW: number;
  powerMidW: number;
  powerHighW: number;
  isPowerRange: boolean;
  segments?: SegmentEvaluationSeries;
}

export type SurfaceFilter = ClimbSurface | "any";

export interface SpatialRadiusFilter {
  centerLat: number;
  centerLon: number;
  radiusKm: number;
}

export interface AttributeFilter {
  surface?: SurfaceFilter;
  minLengthM?: number;
  maxLengthM?: number;
  minAvgGrade?: number;
  maxAvgGrade?: number;
  minGainM?: number;
  maxGainM?: number;
  maxDistanceKm?: number;
  spatial?: SpatialRadiusFilter;
}

export type AttributeSortBy =
  | "closest"
  | "longest"
  | "steepest"
  | "highest_gain";

export type EffortSortBy = "best_match" | "closest" | "longest" | "steepest";

export interface EvaluateClimbOptions {
  fullClimbsOnly?: boolean;
  includeSegmentSeries?: boolean;
}

export interface EffortSearchOptions {
  fullClimbsOnly?: boolean;
  showCadenceLimited?: boolean;
  surface?: SurfaceFilter;
  maxDistanceKm?: number;
  spatial?: SpatialRadiusFilter;
  sortBy?: EffortSortBy;
  includeSegmentSeries?: boolean;
}

export interface EffortEvaluationBatchResult {
  results: ClimbEffortEvaluation[];
  stats: {
    totalInput: number;
    matchedCount: number;
    cadenceLimitedCount: number;
    filteredOutCount: number;
    elapsedMs: number;
  };
}
