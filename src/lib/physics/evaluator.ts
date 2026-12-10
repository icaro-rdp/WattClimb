import type { ClimbWithDistance } from "@/lib/data";
import type { Climb } from "@/lib/schemas";
import { normalizeClimbEntries } from "./filter";
import {
  computeAirDensity,
  precomputeRiderPhysics,
  solveCubicSpeed,
  speedToRpm,
  type PrecomputedRiderPhysics,
} from "./martin";
import { decodeClimbProfile, type DecodedClimbProfile } from "./profile";
import {
  buildAltitudeAdvisory,
  buildReasonChips,
  computeMidClimbTotalScore,
  getSurfaceConfidencePts,
  scoreMatch,
} from "./scoring";
import { analyzeSteepestPitch } from "./steepest";
import {
  BEARING_A,
  BRIEF_DIP_DISCLOSURE_THRESHOLD_M,
  CADENCE_COMFORT_MARGIN_RPM,
  GRAVITY,
  ROLLING_CADENCE_WINDOW_M,
  type ClimbEffortEvaluation,
  type EffortEvaluationBatchResult,
  type EffortSearchOptions,
  type EffortSortBy,
  type EffortWindowStats,
  type EffortWindowType,
  type EvaluateClimbOptions,
  type EvaluationStatus,
  type MatchScore,
  type RiderPhysicsInput,
  type SegmentEvaluationSeries,
  type TargetEffort,
} from "./types";

// Module-local copies prevent Vite/Vitest ESM Proxy getter overhead inside inner loops.
const GRAVITY_VAL = GRAVITY;
const BEARING_A_VAL = BEARING_A;
const COMFORT_MARGIN_VAL = CADENCE_COMFORT_MARGIN_RPM;
const airDensityLocal = computeAirDensity;
const solveCubicLocal = solveCubicSpeed;
const speedToRpmLocal = speedToRpm;
const scoreMidClimbLocal = computeMidClimbTotalScore;

interface PowerBand {
  pLow: number;
  pMid: number;
  pHigh: number;
}

interface WindowSlice {
  startSeg: number;
  endSeg: number;
  endFrac: number;
}

interface SegmentSolutions {
  n: number;
  stepM: number;
  totalMidS: number;
  dtMid: Float64Array;
  dtLow: Float64Array;
  dtHigh: Float64Array;
  vMid: Float64Array;
  rpmLow: Float64Array;
  rpmMid: Float64Array;
  rpmHigh: Float64Array;
}

interface PrefixSums {
  timeMid: Float64Array;
  loss: Float64Array;
  comfortTimeMid: Float64Array;
  gradePct: Float64Array;
  gradePctSq: Float64Array;
}

interface PhysicsScratchBuffers {
  capacity: number;
  elevsM: Float64Array;
  grades: Float64Array;
  midElevsM: Float64Array;
  dtMid: Float64Array;
  dtLow: Float64Array;
  dtHigh: Float64Array;
  vMid: Float64Array;
  rpmLow: Float64Array;
  rpmMid: Float64Array;
  rpmHigh: Float64Array;
  roll100Low: Float64Array;
  roll100Mid: Float64Array;
  feasible: Uint8Array;
  deque: Int32Array;
  prefix: PrefixSums | null;
}

function createScratchBuffers(capacity: number): PhysicsScratchBuffers {
  return {
    capacity,
    elevsM: new Float64Array(capacity + 1),
    grades: new Float64Array(capacity),
    midElevsM: new Float64Array(capacity),
    dtMid: new Float64Array(capacity),
    dtLow: new Float64Array(capacity),
    dtHigh: new Float64Array(capacity),
    vMid: new Float64Array(capacity),
    rpmLow: new Float64Array(capacity),
    rpmMid: new Float64Array(capacity),
    rpmHigh: new Float64Array(capacity),
    roll100Low: new Float64Array(capacity),
    roll100Mid: new Float64Array(capacity),
    feasible: new Uint8Array(capacity),
    deque: new Int32Array(capacity),
    prefix: null,
  };
}

function ensureScratchCapacity(
  scratch: PhysicsScratchBuffers,
  requiredN: number
): PhysicsScratchBuffers {
  if (requiredN <= scratch.capacity) return scratch;
  return createScratchBuffers(Math.max(requiredN, scratch.capacity * 2));
}

function solveSegments(
  climb: Climb,
  decoded: DecodedClimbProfile,
  precomputed: PrecomputedRiderPhysics,
  power: PowerBand,
  scratch?: PhysicsScratchBuffers
): SegmentSolutions {
  const { n, stepM, grades, midElevsM } = decoded;
  const { pLow, pMid, pHigh } = power;
  const isFixedPower = pLow === pHigh;

  const dtMid = scratch ? scratch.dtMid : new Float64Array(n);
  const vMid = scratch ? scratch.vMid : new Float64Array(n);
  const rpmMid = scratch ? scratch.rpmMid : new Float64Array(n);

  const dtLow = isFixedPower
    ? dtMid
    : scratch
      ? scratch.dtLow
      : new Float64Array(n);
  const dtHigh = isFixedPower
    ? dtMid
    : scratch
      ? scratch.dtHigh
      : new Float64Array(n);
  const rpmLow = isFixedPower
    ? rpmMid
    : scratch
      ? scratch.rpmLow
      : new Float64Array(n);
  const rpmHigh = isFixedPower
    ? rpmMid
    : scratch
      ? scratch.rpmHigh
      : new Float64Array(n);

  const wheelCirc = precomputed.wheelCircumferenceM;
  const gearRatio = precomputed.lowestGearRatio;
  const rpmFactor = 60 / (wheelCirc * gearRatio);
  const crr = climb.crr;
  const halfCda = 0.5 * precomputed.cdaWithWheelM2;
  const mg = precomputed.totalMassKg * GRAVITY_VAL;
  const ambientTempC = precomputed.ambientTempC;
  let totalMidS = 0;

  for (let i = 0; i < n; i++) {
    const grade = grades[i]!;
    const invHyp = 1 / Math.sqrt(1 + grade * grade);
    const sinT = grade * invHyp;
    const cosT = invHyp;
    const rho = airDensityLocal(midElevsM[i]!, ambientTempC);
    const A = rho * halfCda;
    const C = mg * (crr * cosT + sinT) + BEARING_A_VAL;

    const vm = solveCubicLocal(pMid, A, C, grade);
    const dtM = stepM / vm;
    totalMidS += dtM;
    vMid[i] = vm;
    dtMid[i] = dtM;
    rpmMid[i] = vm * rpmFactor;

    if (!isFixedPower) {
      const vl = solveCubicLocal(pLow, A, C, grade);
      dtLow[i] = stepM / vl;
      rpmLow[i] = vl * rpmFactor;

      const vh = solveCubicLocal(pHigh, A, C, grade);
      dtHigh[i] = stepM / vh;
      rpmHigh[i] = vh * rpmFactor;
    }
  }

  return {
    n,
    stepM,
    totalMidS,
    dtMid,
    dtLow,
    dtHigh,
    vMid,
    rpmLow,
    rpmMid,
    rpmHigh,
  };
}

function buildPrefixSums(
  decoded: DecodedClimbProfile,
  sols: SegmentSolutions,
  minCadenceRpm: number,
  scratch?: PhysicsScratchBuffers
): PrefixSums {
  const { n, elevsM, grades } = decoded;
  const comfortThreshold = minCadenceRpm + COMFORT_MARGIN_VAL;

  let prefix: PrefixSums;
  if (scratch) {
    if (!scratch.prefix || scratch.prefix.timeMid.length < n + 1) {
      const cap = scratch.capacity + 1;
      scratch.prefix = {
        timeMid: new Float64Array(cap),
        loss: new Float64Array(cap),
        comfortTimeMid: new Float64Array(cap),
        gradePct: new Float64Array(cap),
        gradePctSq: new Float64Array(cap),
      };
    }
    prefix = scratch.prefix;
  } else {
    prefix = {
      timeMid: new Float64Array(n + 1),
      loss: new Float64Array(n + 1),
      comfortTimeMid: new Float64Array(n + 1),
      gradePct: new Float64Array(n + 1),
      gradePctSq: new Float64Array(n + 1),
    };
  }

  const { timeMid, loss, comfortTimeMid, gradePct, gradePctSq } = prefix;

  for (let i = 0; i < n; i++) {
    const dtM = sols.dtMid[i]!;
    timeMid[i + 1] = timeMid[i]! + dtM;

    const dh = elevsM[i + 1]! - elevsM[i]!;
    loss[i + 1] = loss[i]! + (dh < 0 ? -dh : 0);

    comfortTimeMid[i + 1] =
      comfortTimeMid[i]! + (sols.rpmMid[i]! >= comfortThreshold ? dtM : 0);

    const gPct = grades[i]! * 100;
    gradePct[i + 1] = gradePct[i]! + gPct;
    gradePctSq[i + 1] = gradePctSq[i]! + gPct * gPct;
  }

  return prefix;
}

function computeRolling100mRpm(
  dtArr: Float64Array,
  n: number,
  stepM: number,
  rollingWindowSegs: number,
  wheelCirc: number,
  gearRatio: number,
  outBuf?: Float64Array
): { out: Float64Array; len: number } {
  if (n < rollingWindowSegs) {
    return { out: outBuf ?? new Float64Array(0), len: 0 };
  }
  const len = n - rollingWindowSegs + 1;
  const out = outBuf && outBuf.length >= len ? outBuf : new Float64Array(len);
  const windowDistM = rollingWindowSegs * stepM;
  const rpmFactor = 60 / (wheelCirc * gearRatio);

  let dtSum = 0;
  for (let i = 0; i < rollingWindowSegs; i++) {
    dtSum += dtArr[i]!;
  }
  out[0] = (windowDistM / dtSum) * rpmFactor;

  for (let w = 1; w < len; w++) {
    dtSum += dtArr[w + rollingWindowSegs - 1]! - dtArr[w - 1]!;
    out[w] = (windowDistM / dtSum) * rpmFactor;
  }

  return { out, len };
}

function minInRange(arr: Float64Array, start: number, end: number): number {
  let minVal = Infinity;
  for (let i = start; i <= end; i++) {
    const v = arr[i]!;
    if (v < minVal) minVal = v;
  }
  return minVal;
}

function computeWindowMinRollingRpm(
  dtArr: Float64Array,
  rpmArr: Float64Array,
  slice: WindowSlice,
  stepM: number,
  rollingWindowSegs: number,
  wheelCirc: number,
  gearRatio: number
): number {
  const { startSeg, endSeg, endFrac } = slice;
  const maxIdx = endFrac < 0.999 ? endSeg - 1 : endSeg;
  if (maxIdx - startSeg + 1 < rollingWindowSegs) {
    return minInRange(rpmArr, startSeg, endSeg);
  }
  const windowDistM = rollingWindowSegs * stepM;
  const rpmFactor = 60 / (wheelCirc * gearRatio);
  const lastW = maxIdx - rollingWindowSegs + 1;

  let dtSum = 0;
  for (let i = 0; i < rollingWindowSegs; i++) {
    dtSum += dtArr[startSeg + i]!;
  }
  let minRpm = (windowDistM / dtSum) * rpmFactor;

  for (let w = startSeg + 1; w <= lastW; w++) {
    dtSum += dtArr[w + rollingWindowSegs - 1]! - dtArr[w - 1]!;
    const rpm = (windowDistM / dtSum) * rpmFactor;
    if (rpm < minRpm) minRpm = rpm;
  }
  return minRpm;
}

function computeWindowStatsDirect(
  decoded: DecodedClimbProfile,
  sols: SegmentSolutions,
  roll100Low: Float64Array,
  rollingWindowSegs: number,
  precomputed: PrecomputedRiderPhysics,
  slice: WindowSlice,
  isFixedPower: boolean
): EffortWindowStats {
  const { startSeg, endSeg, endFrac } = slice;
  const { stepM, elevsM, grades } = decoded;
  const comfortThreshold = precomputed.minCadenceRpm + COMFORT_MARGIN_VAL;

  let timeMidS = 0;
  let timeLowS = 0;
  let timeHighS = 0;
  let elevGainM = 0;
  let elevLossM = 0;
  let comfortTimeS = 0;
  let sumG = 0;
  let sumG2 = 0;
  let maxElevM = elevsM[startSeg]!;

  for (let k = startSeg; k <= endSeg; k++) {
    const f = k === endSeg ? endFrac : 1;
    const dtM = sols.dtMid[k]! * f;
    timeMidS += dtM;
    timeLowS += sols.dtLow[k]! * f;
    timeHighS += sols.dtHigh[k]! * f;

    const dh = (elevsM[k + 1]! - elevsM[k]!) * f;
    if (dh > 0) elevGainM += dh;
    else elevLossM += -dh;

    const endE = elevsM[k]! + dh;
    if (endE > maxElevM) maxElevM = endE;

    if (sols.rpmMid[k]! >= comfortThreshold) {
      comfortTimeS += dtM;
    }

    const gPct = grades[k]! * 100;
    sumG += gPct;
    sumG2 += gPct * gPct;
  }

  const nSegs = endSeg - startSeg + 1;
  const distM = (endSeg - startSeg + endFrac) * stepM;
  const meanG = sumG / nSegs;
  const variance = Math.max(0, sumG2 / nSegs - meanG * meanG);
  const gradeStdDevPct = Math.sqrt(variance);

  const wheelCirc = precomputed.wheelCircumferenceM;
  const gearRatio = precomputed.lowestGearRatio;
  const maxIdx = endFrac < 0.999 ? endSeg - 1 : endSeg;

  const minRollLow =
    maxIdx - startSeg + 1 >= rollingWindowSegs
      ? minInRange(roll100Low, startSeg, maxIdx - rollingWindowSegs + 1)
      : minInRange(sols.rpmLow, startSeg, endSeg);

  const minRollMid = isFixedPower
    ? minRollLow
    : computeWindowMinRollingRpm(
        sols.dtMid,
        sols.rpmMid,
        slice,
        stepM,
        rollingWindowSegs,
        wheelCirc,
        gearRatio
      );

  const minRollHigh = isFixedPower
    ? minRollLow
    : computeWindowMinRollingRpm(
        sols.dtHigh,
        sols.rpmHigh,
        slice,
        stepM,
        rollingWindowSegs,
        wheelCirc,
        gearRatio
      );

  const startElevM = elevsM[startSeg]!;
  const endElevM =
    elevsM[endSeg]! + (elevsM[endSeg + 1]! - elevsM[endSeg]!) * endFrac;

  return {
    startSeg,
    endSeg,
    endFrac,
    startDistM: startSeg * stepM,
    endDistM: (endSeg + endFrac) * stepM,
    lengthM: distM,
    startElevM,
    endElevM,
    maxElevM,
    elevGainM,
    elevLossM,
    timeMidS,
    timeLowS,
    timeHighS,
    vam: timeMidS > 0 ? (elevGainM / timeMidS) * 3600 : 0,
    avgSpeedKmh: timeMidS > 0 ? (distM / timeMidS) * 3.6 : 0,
    avgRpmLow:
      timeLowS > 0 ? speedToRpmLocal(distM / timeLowS, wheelCirc, gearRatio) : 0,
    avgRpmMid:
      timeMidS > 0 ? speedToRpmLocal(distM / timeMidS, wheelCirc, gearRatio) : 0,
    avgRpmHigh:
      timeHighS > 0
        ? speedToRpmLocal(distM / timeHighS, wheelCirc, gearRatio)
        : 0,
    minRolling100mRpmLow: minRollLow,
    minRolling100mRpmMid: minRollMid,
    minRolling100mRpmHigh: minRollHigh,
    comfortShare: timeMidS > 0 ? comfortTimeS / timeMidS : 0,
    gradeStdDevPct,
  };
}

function buildSegmentSeries(
  decoded: DecodedClimbProfile,
  sols: SegmentSolutions,
  feasible: Uint8Array
): SegmentEvaluationSeries {
  const { n, stepM, elevsM, grades } = decoded;
  const distM = new Float32Array(n);
  const elevM = new Float32Array(n);
  const gradePct = new Float32Array(n);
  const speedMidKmh = new Float32Array(n);
  const rpmLow = new Float32Array(n);
  const rpmMid = new Float32Array(n);
  const rpmHigh = new Float32Array(n);

  for (let i = 0; i < n; i++) {
    distM[i] = i * stepM;
    elevM[i] = elevsM[i]!;
    gradePct[i] = grades[i]! * 100;
    speedMidKmh[i] = sols.vMid[i]! * 3.6;
    rpmLow[i] = sols.rpmLow[i]!;
    rpmMid[i] = sols.rpmMid[i]!;
    rpmHigh[i] = sols.rpmHigh[i]!;
  }

  return {
    distM,
    elevM,
    gradePct,
    speedMidKmh,
    rpmLow,
    rpmMid,
    rpmHigh,
    feasible,
  };
}

function evaluateClimbInternal(
  climb: Climb,
  precomputed: PrecomputedRiderPhysics,
  power: PowerBand,
  targetS: number,
  options?: EvaluateClimbOptions,
  distanceKm?: number,
  scratch?: PhysicsScratchBuffers
): ClimbEffortEvaluation {
  const decoded = decodeClimbProfile(climb.profile, scratch);
  const { n, stepM } = decoded;
  const sols = solveSegments(climb, decoded, precomputed, power, scratch);
  const isFixedPower = power.pLow === power.pHigh;

  const rollingWindowSegs = Math.min(
    n,
    Math.max(1, Math.round(ROLLING_CADENCE_WINDOW_M / stepM))
  );
  const { out: roll100Low, len: roll100Len } = computeRolling100mRpm(
    sols.dtLow,
    n,
    stepM,
    rollingWindowSegs,
    precomputed.wheelCircumferenceM,
    precomputed.lowestGearRatio,
    scratch?.roll100Low
  );

  // Rolling >= 100 m (4 segments) cadence check evaluated conservatively at P_low
  const feasible = scratch ? scratch.feasible : new Uint8Array(n);
  feasible.fill(1, 0, n);
  for (let w = 0; w < roll100Len; w++) {
    if (roll100Low[w]! < precomputed.minCadenceRpm) {
      for (let j = 0; j < rollingWindowSegs; j++) {
        feasible[w + j] = 0;
      }
    }
  }

  // Maximal contiguous feasible runs
  const runs: Array<{ l: number; r: number }> = [];
  let idx = 0;
  while (idx < n) {
    if (feasible[idx] === 0) {
      idx++;
      continue;
    }
    const l = idx;
    while (idx < n && feasible[idx] === 1) idx++;
    runs.push({ l, r: idx - 1 });
  }

  const allFeasible =
    runs.length === 1 && runs[0]!.l === 0 && runs[0]!.r === n - 1;
  const totalMidS = sols.totalMidS;
  const fullClimbsOnly = options?.fullClimbsOnly ?? false;

  let selectedType: EffortWindowType | null = null;
  const winSlice: WindowSlice = { startSeg: 0, endSeg: n - 1, endFrac: 1 };
  let ratioToTarget = totalMidS / targetS;

  // Priority 1 & 2: Full Climb (100%–115%) or Near-Match Full Climb (90%–99.9%)
  if (allFeasible) {
    if (ratioToTarget >= 1.0 && ratioToTarget <= 1.15) {
      selectedType = "full";
    } else if (ratioToTarget >= 0.9 && ratioToTarget < 1.0) {
      selectedType = "full_near_match";
    }
  }

  // Priority 3: From-Base Partial (100% of T_target starting at km 0)
  if (
    !selectedType &&
    !fullClimbsOnly &&
    runs.length > 0 &&
    runs[0]!.l === 0
  ) {
    const baseRun = runs[0]!;
    let acc = 0;
    for (let k = baseRun.l; k <= baseRun.r; k++) {
      const dtK = sols.dtMid[k]!;
      if (acc + dtK >= targetS) {
        selectedType = "from_base";
        winSlice.startSeg = 0;
        winSlice.endSeg = k;
        winSlice.endFrac = (targetS - acc) / dtK;
        ratioToTarget = 1;
        break;
      }
      acc += dtK;
    }
  }

  // Priority 4: Mid-Climb Partial (O(N) two-pointer + monotonic deque scan at P_mid)
  if (!selectedType && !fullClimbsOnly && runs.length > 0) {
    const hasLongEnoughRun = runs.some((run) => {
      let sum = 0;
      for (let k = run.l; k <= run.r; k++) sum += sols.dtMid[k]!;
      return sum >= targetS;
    });

    if (hasLongEnoughRun) {
      const prefix = buildPrefixSums(
        decoded,
        sols,
        precomputed.minCadenceRpm,
        scratch
      );
      const roll100Mid = isFixedPower
        ? roll100Low
        : computeRolling100mRpm(
            sols.dtMid,
            n,
            stepM,
            rollingWindowSegs,
            precomputed.wheelCircumferenceM,
            precomputed.lowestGearRatio,
            scratch?.roll100Mid
          ).out;

      const { elevsM } = decoded;
      const comfortThreshold = precomputed.minCadenceRpm + COMFORT_MARGIN_VAL;
      const surfacePts = getSurfaceConfidencePts(climb);

      let bestScoreTotal = -1;
      let bestStartSeg = 0;
      let bestEndSeg = 0;
      let bestEndFrac = 1;

      const deque = scratch ? scratch.deque : new Int32Array(n);

      for (let ri = 0; ri < runs.length; ri++) {
        const run = runs[ri]!;
        const runTimeS = prefix.timeMid[run.r + 1]! - prefix.timeMid[run.l]!;
        if (runTimeS < targetS) continue;

        let dqHead = 0;
        let dqTail = 0;
        let pushedUpTo = run.l - 1;

        let jPtr = run.l;
        let curS = 0;

        for (let iPtr = run.l; iPtr <= run.r; iPtr++) {
          if (jPtr < iPtr) {
            jPtr = iPtr;
            curS = 0;
          }
          while (jPtr <= run.r && curS + sols.dtMid[jPtr]! < targetS) {
            curS += sols.dtMid[jPtr]!;
            jPtr++;
          }
          if (jPtr > run.r) break;

          const fracMid = (targetS - curS) / sols.dtMid[jPtr]!;
          const maxIdx = fracMid < 0.999 ? jPtr - 1 : jPtr;

          let minRollMidForCand: number;
          if (maxIdx - iPtr + 1 >= rollingWindowSegs) {
            const upperW = maxIdx - rollingWindowSegs + 1;
            while (pushedUpTo < upperW) {
              pushedUpTo++;
              const val = roll100Mid[pushedUpTo]!;
              while (
                dqTail > dqHead &&
                roll100Mid[deque[dqTail - 1]!]! >= val
              ) {
                dqTail--;
              }
              deque[dqTail++] = pushedUpTo;
            }
            while (dqHead < dqTail && deque[dqHead]! < iPtr) {
              dqHead++;
            }
            minRollMidForCand =
              dqHead < dqTail
                ? roll100Mid[deque[dqHead]!]!
                : minInRange(sols.rpmMid, iPtr, jPtr);
          } else {
            minRollMidForCand = minInRange(sols.rpmMid, iPtr, jPtr);
          }

          const lastDt = sols.dtMid[jPtr]! * fracMid;
          const timeMidS = prefix.timeMid[jPtr]! - prefix.timeMid[iPtr]! + lastDt;
          const comfortTimeS =
            prefix.comfortTimeMid[jPtr]! -
            prefix.comfortTimeMid[iPtr]! +
            (sols.rpmMid[jPtr]! >= comfortThreshold ? lastDt : 0);
          const comfortShare = timeMidS > 0 ? comfortTimeS / timeMidS : 0;

          const lastDh = (elevsM[jPtr + 1]! - elevsM[jPtr]!) * fracMid;
          const elevLossM =
            prefix.loss[jPtr]! -
            prefix.loss[iPtr]! +
            (lastDh < 0 ? -lastDh : 0);

          const nSegs = jPtr - iPtr + 1;
          const sumG = prefix.gradePct[jPtr + 1]! - prefix.gradePct[iPtr]!;
          const sumG2 =
            prefix.gradePctSq[jPtr + 1]! - prefix.gradePctSq[iPtr]!;
          const meanG = sumG / nSegs;
          const gradeStdDevPct = Math.sqrt(
            Math.max(0, sumG2 / nSegs - meanG * meanG)
          );

          const candTotal = scoreMidClimbLocal(
            minRollMidForCand,
            comfortShare,
            gradeStdDevPct,
            elevLossM,
            surfacePts,
            precomputed.minCadenceRpm
          );

          // Strictly greater preserves earliest start on equal Match Score
          if (candTotal > bestScoreTotal) {
            bestScoreTotal = candTotal;
            bestStartSeg = iPtr;
            bestEndSeg = jPtr;
            bestEndFrac = fracMid;
          }

          if (jPtr > iPtr) {
            curS -= sols.dtMid[iPtr]!;
          } else {
            jPtr = iPtr + 1;
            curS = 0;
          }
        }
      }

      if (bestScoreTotal >= 0) {
        selectedType = "mid_climb";
        winSlice.startSeg = bestStartSeg;
        winSlice.endSeg = bestEndSeg;
        winSlice.endFrac = bestEndFrac;
        ratioToTarget = 1;
      }
    }
  }

  let status: EvaluationStatus = "matched";
  let cadenceLimited = false;

  if (!selectedType) {
    winSlice.startSeg = 0;
    winSlice.endSeg = n - 1;
    winSlice.endFrac = 1;
    ratioToTarget = totalMidS / targetS;

    // Check duration admissibility before cadence_limited so too-short/too-long climbs
    // do not get surfaced under "Show cadence-limited climbs".
    if (ratioToTarget < 0.9) {
      status = "too_short";
      selectedType = "too_short";
    } else if (fullClimbsOnly && ratioToTarget > 1.15) {
      status = "too_long";
      selectedType = "too_long";
    } else if (!allFeasible) {
      status = "cadence_limited";
      cadenceLimited = true;
      selectedType = "cadence_limited";
    } else {
      status = "too_short";
      selectedType = "too_short";
    }
  }

  const windowStats = computeWindowStatsDirect(
    decoded,
    sols,
    roll100Low,
    rollingWindowSegs,
    precomputed,
    winSlice,
    isFixedPower
  );

  const score: MatchScore = scoreMatch(
    climb,
    selectedType,
    ratioToTarget,
    windowStats,
    precomputed.minCadenceRpm
  );

  const steepest = analyzeSteepestPitch(
    climb,
    decoded,
    precomputed,
    power.pLow,
    sols.dtLow
  );
  const altitudeAdvisory = buildAltitudeAdvisory(
    windowStats.maxElevM,
    climb.maxElevM
  );
  const briefDipM =
    windowStats.elevLossM >= BRIEF_DIP_DISCLOSURE_THRESHOLD_M
      ? Math.round(windowStats.elevLossM)
      : 0;

  const chips = buildReasonChips({
    climb,
    windowType: selectedType,
    window: windowStats,
    targetS,
    minSteepest100mRpm: steepest.steepest100mRpm,
    altitudeAdvisory,
  });

  const result: ClimbEffortEvaluation = {
    climbId: climb.id,
    climb,
    ...(distanceKm !== undefined ? { distanceKm } : {}),
    status,
    cadenceLimited,
    windowType: selectedType,
    window: windowStats,
    score,
    steepest,
    altitudeAdvisory,
    briefDipM,
    chips,
    powerLowW: power.pLow,
    powerMidW: power.pMid,
    powerHighW: power.pHigh,
    isPowerRange: !isFixedPower,
  };

  if (options?.includeSegmentSeries) {
    result.segments = buildSegmentSeries(decoded, sols, feasible.slice(0, n));
  }

  return result;
}

function validateAndNormalizeEffort(effort: TargetEffort): {
  power: PowerBand;
  targetS: number;
} {
  if (!Number.isFinite(effort.powerLowW) || effort.powerLowW <= 0) {
    throw new RangeError(`powerLowW must be > 0, got ${effort.powerLowW}`);
  }
  if (!Number.isFinite(effort.powerHighW) || effort.powerHighW <= 0) {
    throw new RangeError(`powerHighW must be > 0, got ${effort.powerHighW}`);
  }
  if (!Number.isFinite(effort.durationMin) || effort.durationMin <= 0) {
    throw new RangeError(`durationMin must be > 0, got ${effort.durationMin}`);
  }
  const pLow = Math.min(effort.powerLowW, effort.powerHighW);
  const pHigh = Math.max(effort.powerLowW, effort.powerHighW);
  const pMid = (pLow + pHigh) * 0.5;
  const targetS = effort.durationMin * 60;
  return { power: { pLow, pMid, pHigh }, targetS };
}

/**
 * Evaluates a single Climb against a RiderProfile's physics baseline and TargetEffort.
 */
export function evaluateClimb(
  climb: Climb,
  rider: RiderPhysicsInput,
  effort: TargetEffort,
  options?: EvaluateClimbOptions,
  distanceKm?: number
): ClimbEffortEvaluation {
  const precomputed = precomputeRiderPhysics(rider);
  const { power, targetS } = validateAndNormalizeEffort(effort);
  return evaluateClimbInternal(
    climb,
    precomputed,
    power,
    targetS,
    options,
    distanceKm
  );
}

function compareEffortEvaluations(
  a: ClimbEffortEvaluation,
  b: ClimbEffortEvaluation,
  sortBy: EffortSortBy
): number {
  if (a.status === "matched" && b.status !== "matched") return -1;
  if (b.status === "matched" && a.status !== "matched") return 1;

  if (sortBy === "closest") {
    return (
      (a.distanceKm ?? Infinity) - (b.distanceKm ?? Infinity) ||
      b.score.total - a.score.total
    );
  }
  if (sortBy === "longest") {
    return (
      b.climb.lengthM - a.climb.lengthM ||
      b.score.total - a.score.total ||
      (a.distanceKm ?? Infinity) - (b.distanceKm ?? Infinity)
    );
  }
  if (sortBy === "steepest") {
    return (
      b.climb.avgGrade - a.climb.avgGrade ||
      b.score.total - a.score.total ||
      (a.distanceKm ?? Infinity) - (b.distanceKm ?? Infinity)
    );
  }

  return (
    b.score.total - a.score.total ||
    (a.distanceKm ?? Infinity) - (b.distanceKm ?? Infinity) ||
    a.climbId.localeCompare(b.climbId)
  );
}

/**
 * Evaluates and ranks a batch of candidate Climbs for Effort-Based Search (US4).
 */
export function evaluateClimbsForEffort(
  entries: readonly (Climb | ClimbWithDistance)[],
  rider: RiderPhysicsInput,
  effort: TargetEffort,
  options: EffortSearchOptions = {}
): EffortEvaluationBatchResult {
  const startMs = performance.now();
  const normalized = normalizeClimbEntries(entries, options.spatial);
  const precomputed = precomputeRiderPhysics(rider);
  const { power, targetS } = validateAndNormalizeEffort(effort);

  const surfaceFilter = options.surface ?? "any";
  const maxDistanceKm = options.maxDistanceKm;
  const showCadenceLimited = options.showCadenceLimited ?? false;
  const sortBy: EffortSortBy = options.sortBy ?? "best_match";

  const results: ClimbEffortEvaluation[] = [];
  let matchedCount = 0;
  let cadenceLimitedCount = 0;
  let filteredOutCount = entries.length - normalized.length;
  let scratch = createScratchBuffers(512);

  for (let i = 0; i < normalized.length; i++) {
    const { climb, distanceKm } = normalized[i]!;

    if (surfaceFilter !== "any" && climb.surface !== surfaceFilter) {
      filteredOutCount++;
      continue;
    }
    if (maxDistanceKm !== undefined && distanceKm > maxDistanceKm) {
      filteredOutCount++;
      continue;
    }

    scratch = ensureScratchCapacity(scratch, climb.profile.elevDeltaCm.length);

    const evaluation = evaluateClimbInternal(
      climb,
      precomputed,
      power,
      targetS,
      {
        fullClimbsOnly: options.fullClimbsOnly,
        includeSegmentSeries: options.includeSegmentSeries ?? false,
      },
      distanceKm,
      scratch
    );

    if (evaluation.status === "matched") {
      matchedCount++;
      results.push(evaluation);
    } else if (evaluation.status === "cadence_limited") {
      cadenceLimitedCount++;
      if (showCadenceLimited) {
        results.push(evaluation);
      } else {
        filteredOutCount++;
      }
    } else {
      filteredOutCount++;
    }
  }

  results.sort((a, b) => compareEffortEvaluations(a, b, sortBy));

  const elapsedMs = performance.now() - startMs;
  return {
    results,
    stats: {
      totalInput: entries.length,
      matchedCount,
      cadenceLimitedCount,
      filteredOutCount,
      elapsedMs,
    },
  };
}
