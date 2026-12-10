import type { Climb } from "@/lib/schemas";
import {
  ALTITUDE_POWER_DROP_PCT_PER_1000M,
  BRIEF_DIP_DISCLOSURE_THRESHOLD_M,
  HIGH_ALTITUDE_THRESHOLD_M,
  type AltitudeAdvisory,
  type EffortWindowStats,
  type EffortWindowType,
  type MatchScore,
  type MatchScoreTier,
  type ReasonChip,
} from "./types";

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

/**
 * Formats seconds as `M:SS` (or `H:MM:SS` when >= 1 hour).
 */
export function formatDurationMmSs(totalSeconds: number): string {
  const s = Math.max(0, Math.round(totalSeconds));
  const hours = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  if (hours > 0) {
    return `${hours}:${mins < 10 ? "0" : ""}${mins}:${secs < 10 ? "0" : ""}${secs}`;
  }
  return `${mins}:${secs < 10 ? "0" : ""}${secs}`;
}

export function getMatchScoreTier(total: number): MatchScoreTier {
  if (total >= 85) return "excellent";
  if (total >= 70) return "good";
  if (total >= 50) return "fair";
  return "marginal";
}

export function getSurfaceConfidencePts(
  climb: Pick<Climb, "surface" | "surfaceInferred">
): number {
  return climb.surface !== "paved" ? 6 : climb.surfaceInferred ? 7 : 10;
}

function computeCadenceFitPts(
  minRolling100mRpmMid: number,
  comfortShare: number,
  minCadenceRpm: number
): number {
  const headroomRpm = minRolling100mRpmMid - minCadenceRpm;
  let headroomPts: number;
  if (headroomRpm >= 15) {
    headroomPts = 20;
  } else if (headroomRpm >= 0) {
    headroomPts = 6 + 14 * (headroomRpm / 15);
  } else {
    headroomPts = Math.max(0, 6 + headroomRpm * 0.6);
  }
  const comfortPts = 15 * clamp(comfortShare, 0, 1);
  return clamp(headroomPts + comfortPts, 0, 35);
}

function computeSteadinessPts(
  gradeStdDevPct: number,
  elevLossM: number
): number {
  const stdPenalty = Math.min(
    14,
    Math.max(0, (gradeStdDevPct - 1.5) * 2.5)
  );
  const dipPenalty = Math.min(10, elevLossM / 3);
  return Math.max(0, 20 - stdPenalty - dipPenalty);
}

/**
 * Allocation-free scalar Match Score helper for Mid-Climb two-pointer scanning.
 */
export function computeMidClimbTotalScore(
  minRolling100mRpmMid: number,
  comfortShare: number,
  gradeStdDevPct: number,
  elevLossM: number,
  surfacePts: number,
  minCadenceRpm: number
): number {
  const cadencePts = computeCadenceFitPts(
    minRolling100mRpmMid,
    comfortShare,
    minCadenceRpm
  );
  const steadinessPts = computeSteadinessPts(gradeStdDevPct, elevLossM);
  return clamp(Math.round(25 + cadencePts + steadinessPts + surfacePts), 0, 100);
}

/**
 * Computes the 0–100 Match Score from docs/spec/v1-spec.md (§4.3):
 * 35 executability + 35 cadence/gearing fit + 20 steadiness/dip purity + 10 surface confidence.
 * Evaluated at midpoint target power P_mid.
 */
export function scoreMatch(
  climb: Pick<Climb, "surface" | "surfaceInferred">,
  windowType: EffortWindowType,
  ratioToTarget: number,
  winStats: Pick<
    EffortWindowStats,
    "minRolling100mRpmMid" | "comfortShare" | "gradeStdDevPct" | "elevLossM"
  >,
  minCadenceRpm: number
): MatchScore {
  if (windowType === "too_short" || windowType === "too_long") {
    return {
      total: 0,
      tier: "marginal",
      breakdown: {
        executability: 0,
        cadenceFit: 0,
        steadiness: 0,
        surface: 0,
      },
    };
  }

  // 1. Effort Executability (35 pts)
  let execPts = 0;
  if (windowType === "full") {
    execPts = 35;
  } else if (windowType === "from_base") {
    execPts = 32;
  } else if (windowType === "mid_climb") {
    execPts = 25;
  } else if (windowType === "full_near_match") {
    execPts = 15 + 15 * clamp((ratioToTarget - 0.9) / 0.1, 0, 1);
  } else if (windowType === "cadence_limited") {
    if (ratioToTarget >= 1.0 && ratioToTarget <= 1.15) {
      execPts = 35;
    } else if (ratioToTarget > 1.15) {
      execPts = 32;
    } else {
      execPts = 15 + 15 * clamp((ratioToTarget - 0.9) / 0.1, 0, 1);
    }
  }

  // 2. Rider-Specific Cadence & Gearing Fit (35 pts)
  const cadencePts = computeCadenceFitPts(
    winStats.minRolling100mRpmMid,
    winStats.comfortShare,
    minCadenceRpm
  );

  // 3. Gradient Steadiness & Dip Purity (20 pts)
  const steadinessPts = computeSteadinessPts(
    winStats.gradeStdDevPct,
    winStats.elevLossM
  );

  // 4. Surface & Data Confidence (10 pts)
  const surfacePts = getSurfaceConfidencePts(climb);

  const total = clamp(
    Math.round(execPts + cadencePts + steadinessPts + surfacePts),
    0,
    100
  );

  return {
    total,
    tier: getMatchScoreTier(total),
    breakdown: {
      executability: round1(execPts),
      cadenceFit: round1(cadencePts),
      steadiness: round1(steadinessPts),
      surface: surfacePts,
    },
  };
}

/**
 * Returns a window-aware high-altitude advisory (> 1,500 m), distinguishing whether
 * the active Effort Window climbs above 1,500 m or only the full Climb summit does.
 */
export function buildAltitudeAdvisory(
  windowMaxElevM: number,
  climbMaxElevM: number
): AltitudeAdvisory | null {
  if (windowMaxElevM > HIGH_ALTITUDE_THRESHOLD_M) {
    const estimatedPowerDropPct = round1(
      ((windowMaxElevM - HIGH_ALTITUDE_THRESHOLD_M) / 1000) *
        ALTITUDE_POWER_DROP_PCT_PER_1000M
    );
    return {
      scope: "window",
      maxElevM: Math.round(windowMaxElevM),
      estimatedPowerDropPct,
    };
  }

  if (climbMaxElevM > HIGH_ALTITUDE_THRESHOLD_M) {
    return {
      scope: "summit_only",
      summitElevM: Math.round(climbMaxElevM),
      windowMaxElevM: Math.round(windowMaxElevM),
      estimatedPowerDropPct: 0,
    };
  }

  return null;
}

export function buildReasonChips(params: {
  climb: Pick<Climb, "surface" | "surfaceInferred">;
  windowType: EffortWindowType;
  window: EffortWindowStats;
  targetS: number;
  minSteepest100mRpm: number;
  altitudeAdvisory: AltitudeAdvisory | null;
}): ReasonChip[] {
  const {
    climb,
    windowType,
    window,
    targetS,
    minSteepest100mRpm,
    altitudeAdvisory,
  } = params;
  const chips: ReasonChip[] = [];

  if (windowType === "full") {
    chips.push({ kind: "window_full", tone: "info", text: "Full climb" });
  } else if (windowType === "full_near_match") {
    const shortByS = Math.max(1, Math.round(targetS - window.timeMidS));
    chips.push({
      kind: "window_near_match",
      tone: "warn",
      text: `${formatDurationMmSs(shortByS)} shorter than target`,
      shortByS,
    });
  } else if (windowType === "from_base") {
    const endDistKm = round1(window.endDistM / 1000);
    chips.push({
      kind: "window_from_base",
      tone: "info",
      text: `First ${endDistKm.toFixed(1)} km from base`,
      endDistKm,
    });
  } else if (windowType === "mid_climb") {
    const startDistKm = round1(window.startDistM / 1000);
    const endDistKm = round1(window.endDistM / 1000);
    chips.push({
      kind: "window_mid_climb",
      tone: "info",
      text: `Mid-climb km ${startDistKm.toFixed(1)} → ${endDistKm.toFixed(1)}`,
      startDistKm,
      endDistKm,
    });
  } else if (windowType === "cadence_limited") {
    const minRpm = Math.round(minSteepest100mRpm);
    chips.push({
      kind: "cadence_limited",
      tone: "bad",
      text: `Cadence-limited (${minRpm} RPM min)`,
      minRpm,
    });
  } else if (windowType === "too_long") {
    const totalTimeS = Math.round(window.timeMidS);
    chips.push({
      kind: "too_long",
      tone: "bad",
      text: `Too long (${formatDurationMmSs(totalTimeS)} total)`,
      totalTimeS,
    });
  } else {
    const totalTimeS = Math.round(window.timeMidS);
    chips.push({
      kind: "too_short",
      tone: "bad",
      text: `Too short (${formatDurationMmSs(totalTimeS)} total)`,
      totalTimeS,
    });
  }

  if (climb.surface === "gravel") {
    chips.push({
      kind: "surface_gravel",
      tone: "warn",
      text: climb.surfaceInferred ? "Gravel (unverified)" : "Gravel (est. Crr)",
      inferred: climb.surfaceInferred,
    });
  } else if (climb.surface === "cobbles") {
    chips.push({
      kind: "surface_cobbles",
      tone: "warn",
      text: climb.surfaceInferred ? "Cobbles (unverified)" : "Cobbles",
      inferred: climb.surfaceInferred,
    });
  } else if (climb.surfaceInferred) {
    chips.push({
      kind: "surface_paved_unverified",
      tone: "warn",
      text: "Paved (unverified)",
    });
  } else {
    chips.push({
      kind: "surface_paved",
      tone: "normal",
      text: "Paved",
    });
  }

  if (window.elevLossM >= BRIEF_DIP_DISCLOSURE_THRESHOLD_M) {
    const lossM = Math.round(window.elevLossM);
    chips.push({
      kind: "brief_dip",
      tone: "warn",
      text: `Includes brief dip (-${lossM} m)`,
      lossM,
    });
  }

  if (altitudeAdvisory?.scope === "window") {
    chips.push({
      kind: "high_altitude_window",
      tone: "info",
      text: `High altitude (${altitudeAdvisory.maxElevM} m): ~5% power drop / 1,000 m > 1,500 m`,
      maxElevM: altitudeAdvisory.maxElevM,
      estimatedPowerDropPct: altitudeAdvisory.estimatedPowerDropPct,
    });
  } else if (altitudeAdvisory?.scope === "summit_only") {
    chips.push({
      kind: "high_altitude_summit_only",
      tone: "normal",
      text: `Climb summit > 1,500 m (${altitudeAdvisory.summitElevM} m)`,
      summitElevM: altitudeAdvisory.summitElevM,
    });
  }

  return chips;
}
