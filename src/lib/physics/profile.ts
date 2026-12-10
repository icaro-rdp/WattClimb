import type { ClimbProfile } from "@/lib/schemas";

export interface DecodedClimbProfile {
  n: number;
  stepM: number;
  elevsM: Float64Array;
  grades: Float64Array;
  midElevsM: Float64Array;
}

/**
 * Decodes a quantized 25 m Climb profile into typed Float64Array buffers
 * matching schemas/profile.py elevation and segment grade semantics.
 * Optionally writes into caller-supplied scratch buffers to avoid per-Climb allocations.
 */
export function decodeClimbProfile(
  profile: ClimbProfile,
  scratch?: {
    elevsM: Float64Array;
    grades: Float64Array;
    midElevsM: Float64Array;
  }
): DecodedClimbProfile {
  const n = profile.elevDeltaCm.length;
  const stepM = profile.stepM;
  if (n === 0) {
    throw new RangeError("Climb profile must contain at least 1 segment");
  }

  const elevsM =
    scratch && scratch.elevsM.length >= n + 1
      ? scratch.elevsM
      : new Float64Array(n + 1);
  const grades =
    scratch && scratch.grades.length >= n
      ? scratch.grades
      : new Float64Array(n);
  const midElevsM =
    scratch && scratch.midElevsM.length >= n
      ? scratch.midElevsM
      : new Float64Array(n);

  const deltas = profile.elevDeltaCm;
  const invStep = 1 / stepM;
  let elevM = profile.startElevCm * 0.01;
  elevsM[0] = elevM;

  for (let i = 0; i < n; i++) {
    const dhM = deltas[i]! * 0.01;
    const nextElevM = elevM + dhM;
    elevsM[i + 1] = nextElevM;
    grades[i] = dhM * invStep;
    midElevsM[i] = elevM + dhM * 0.5;
    elevM = nextElevM;
  }

  return {
    n,
    stepM,
    elevsM,
    grades,
    midElevsM,
  };
}
