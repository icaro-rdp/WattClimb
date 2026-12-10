import type { Climb } from "@/lib/schemas";
import {
  minViableSpeedMs,
  powerForSpeed,
  solveSegmentSpeedFast,
  speedToRpm,
  type PrecomputedRiderPhysics,
} from "./martin";
import type { DecodedClimbProfile } from "./profile";
import type { SteepestPitchAnalysis } from "./types";

function findSteepestGeometricWindow(
  elevsM: Float64Array,
  n: number,
  stepM: number,
  targetWindowM: number
): { startIdx: number; winSegs: number; grade: number } {
  const winSegs = Math.min(Math.max(1, Math.round(targetWindowM / stepM)), n);
  const spanM = winSegs * stepM;
  let bestStartIdx = 0;
  let bestGrade = -Infinity;

  for (let i = 0; i <= n - winSegs; i++) {
    const grade = (elevsM[i + winSegs]! - elevsM[i]!) / spanM;
    if (grade > bestGrade) {
      bestGrade = grade;
      bestStartIdx = i;
    }
  }

  return { startIdx: bestStartIdx, winSegs, grade: bestGrade };
}

function findSlowestRollingWindow(
  dtLow: Float64Array,
  elevsM: Float64Array,
  n: number,
  stepM: number,
  targetWindowM: number
): { startIdx: number; winSegs: number; grade: number; dtSum: number } {
  const winSegs = Math.min(Math.max(1, Math.round(targetWindowM / stepM)), n);
  const spanM = winSegs * stepM;

  let dtSum = 0;
  for (let j = 0; j < winSegs; j++) {
    dtSum += dtLow[j]!;
  }

  let bestStartIdx = 0;
  let maxDtSum = dtSum;
  let bestGrade = (elevsM[winSegs]! - elevsM[0]!) / spanM;

  for (let i = 1; i <= n - winSegs; i++) {
    dtSum += dtLow[i + winSegs - 1]! - dtLow[i - 1]!;
    const grade = (elevsM[i + winSegs]! - elevsM[i]!) / spanM;
    if (dtSum > maxDtSum || (dtSum === maxDtSum && grade > bestGrade)) {
      maxDtSum = dtSum;
      bestStartIdx = i;
      bestGrade = grade;
    }
  }

  return { startIdx: bestStartIdx, winSegs, grade: bestGrade, dtSum: maxDtSum };
}

function computeWindowHarmonicSpeed(
  powerW: number,
  startIdx: number,
  winSegs: number,
  decoded: DecodedClimbProfile,
  crr: number,
  precomputed: PrecomputedRiderPhysics
): number {
  const { stepM, grades, midElevsM } = decoded;
  let dtSum = 0;
  for (let j = 0; j < winSegs; j++) {
    const k = startIdx + j;
    const v = solveSegmentSpeedFast(
      powerW,
      grades[k]!,
      midElevsM[k]!,
      crr,
      precomputed
    );
    dtSum += stepM / v;
  }
  return (winSegs * stepM) / dtSum;
}

/**
 * Computes TrainerDay-style steepest-100m and steepest-1km pitch metrics plus
 * the cassette cog tooth count or extra watts required to hold minCadenceRpm.
 *
 * When dtLow is provided, the 100 m bottleneck uses the exact rolling-100m
 * harmonic speed (`100 / Σdt_i`) so `isCadenceFeasible` never disagrees with
 * the rolling-100m cadence gate on mixed-grade pitches.
 */
export function analyzeSteepestPitch(
  climb: Climb,
  decoded: DecodedClimbProfile,
  precomputed: PrecomputedRiderPhysics,
  powerLowW: number,
  dtLow?: Float64Array
): SteepestPitchAnalysis {
  const { n, stepM, elevsM } = decoded;

  const w100 = dtLow
    ? findSlowestRollingWindow(dtLow, elevsM, n, stepM, 100)
    : (() => {
        const geom = findSteepestGeometricWindow(elevsM, n, stepM, 100);
        return { ...geom, dtSum: 0 };
      })();

  const w1k = findSteepestGeometricWindow(elevsM, n, stepM, 1000);

  const midElev100 =
    (elevsM[w100.startIdx]! + elevsM[w100.startIdx + w100.winSegs]!) * 0.5;
  const v100 = dtLow
    ? (w100.winSegs * stepM) / w100.dtSum
    : solveSegmentSpeedFast(
        powerLowW,
        w100.grade,
        midElev100,
        climb.crr,
        precomputed
      );
  const rpm100 = speedToRpm(
    v100,
    precomputed.wheelCircumferenceM,
    precomputed.lowestGearRatio
  );

  const midElev1k =
    (elevsM[w1k.startIdx]! + elevsM[w1k.startIdx + w1k.winSegs]!) * 0.5;
  let v1k: number;
  if (dtLow) {
    let dt1k = 0;
    for (let j = 0; j < w1k.winSegs; j++) {
      dt1k += dtLow[w1k.startIdx + j]!;
    }
    v1k = (w1k.winSegs * stepM) / dt1k;
  } else {
    v1k = solveSegmentSpeedFast(
      powerLowW,
      w1k.grade,
      midElev1k,
      climb.crr,
      precomputed
    );
  }
  const rpm1k = speedToRpm(
    v1k,
    precomputed.wheelCircumferenceM,
    precomputed.lowestGearRatio
  );

  const vMinReq = minViableSpeedMs(
    precomputed.minCadenceRpm,
    precomputed.wheelCircumferenceM,
    precomputed.lowestGearRatio
  );
  const meanGradeRequiredPower = Math.ceil(
    powerForSpeed(vMinReq, w100.grade, midElev100, climb.crr, precomputed)
  );

  const isCadenceFeasible = rpm100 >= precomputed.minCadenceRpm;
  let requiredPowerW = meanGradeRequiredPower;

  if (!isCadenceFeasible && dtLow) {
    // Refine via integer binary search so P_low + deltaPowerW clears the mixed-grade harmonic gate.
    let lo = Math.floor(powerLowW);
    let hi = Math.max(lo + 1, meanGradeRequiredPower);
    let step = 16;
    while (
      computeWindowHarmonicSpeed(
        hi,
        w100.startIdx,
        w100.winSegs,
        decoded,
        climb.crr,
        precomputed
      ) < vMinReq
    ) {
      lo = hi;
      hi += step;
      step *= 2;
      if (hi > 5000) break;
    }

    while (lo + 1 < hi) {
      const mid = (lo + hi) >> 1;
      const vMid = computeWindowHarmonicSpeed(
        mid,
        w100.startIdx,
        w100.winSegs,
        decoded,
        climb.crr,
        precomputed
      );
      if (vMid >= vMinReq) {
        hi = mid;
      } else {
        lo = mid;
      }
    }
    requiredPowerW = hi;
  }

  const deltaPowerW = isCadenceFeasible
    ? 0
    : Math.max(1, Math.ceil(requiredPowerW - powerLowW));

  const reqRatio =
    (60 * v100) /
    (precomputed.minCadenceRpm * precomputed.wheelCircumferenceM);
  const requiredCogT = Math.ceil(
    precomputed.lowestChainringT / Math.max(0.25, reqRatio)
  );

  return {
    steepest100mStartM: w100.startIdx * stepM,
    steepest100mEndM: (w100.startIdx + w100.winSegs) * stepM,
    steepest100mGradePct: w100.grade * 100,
    steepest100mSpeedKmh: v100 * 3.6,
    steepest100mRpm: rpm100,
    steepest1kmStartM: w1k.startIdx * stepM,
    steepest1kmEndM: (w1k.startIdx + w1k.winSegs) * stepM,
    steepest1kmGradePct: w1k.grade * 100,
    steepest1kmSpeedKmh: v1k * 3.6,
    steepest1kmRpm: rpm1k,
    requiredCogT,
    requiredPowerW,
    deltaPowerW,
    isCadenceFeasible,
  };
}
