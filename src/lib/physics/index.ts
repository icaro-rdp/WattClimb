export {
  ALTITUDE_POWER_DROP_PCT_PER_1000M,
  BEARING_A,
  BEARING_B,
  BRIEF_DIP_DISCLOSURE_THRESHOLD_M,
  CADENCE_COMFORT_MARGIN_RPM,
  DRIVETRAIN_ETA,
  getLowestGearRatio,
  GRAVITY,
  HIGH_ALTITUDE_THRESHOLD_M,
  MAX_DIP_SPEED_MS,
  MIN_SOLVED_SPEED_MS,
  POSTURE_MULTIPLIERS,
  ROLLING_CADENCE_WINDOW_M,
  STEP_M,
  TIRE_CIRCUMFERENCE_PRESETS,
  WHEEL_DRAG_FW,
  type AltitudeAdvisory,
  type AttributeFilter,
  type AttributeSortBy,
  type ChipTone,
  type ClimbEffortEvaluation,
  type ClimbingPosture,
  type EffortEvaluationBatchResult,
  type EffortSearchOptions,
  type EffortSortBy,
  type EffortWindowStats,
  type EffortWindowType,
  type EvaluateClimbOptions,
  type EvaluationStatus,
  type GearingSetup,
  type MatchScore,
  type MatchScoreBreakdown,
  type MatchScoreTier,
  type ReasonChip,
  type RiderPhysicsInput,
  type SegmentEvaluationSeries,
  type SpatialRadiusFilter,
  type SteepestPitchAnalysis,
  type SurfaceFilter,
  type TargetEffort,
  type TireSizePreset,
} from "./types";

export {
  computeAirDensity,
  computeCdA,
  computeVam,
  minViableSpeedMs,
  powerForSpeed,
  precomputeRiderPhysics,
  solveCubicSpeed,
  solveSegmentSpeed,
  solveSegmentSpeedFast,
  speedToRpm,
  type PrecomputedRiderPhysics,
} from "./martin";

export {
  decodeClimbProfile,
  type DecodedClimbProfile,
} from "./profile";

export { analyzeSteepestPitch } from "./steepest";

export {
  buildAltitudeAdvisory,
  buildReasonChips,
  computeMidClimbTotalScore,
  formatDurationMmSs,
  getMatchScoreTier,
  getSurfaceConfidencePts,
  scoreMatch,
} from "./scoring";

export {
  filterClimbsByAttributes,
  normalizeClimbEntries,
} from "./filter";

export {
  evaluateClimb,
  evaluateClimbsForEffort,
} from "./evaluator";

export {
  createPhysicsWorkerHandler,
  type PhysicsWorkerHandler,
} from "./worker/handler";

export {
  PhysicsWorkerClient,
  WorkerRequestSupersededError,
  type PhysicsWorkerChannel,
  type PhysicsWorkerClientOptions,
} from "./worker/client";

export type {
  PhysicsWorkerRequest,
  PhysicsWorkerResponse,
  WorkerLike,
} from "./worker/protocol";
