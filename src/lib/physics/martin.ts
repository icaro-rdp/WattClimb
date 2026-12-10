import {
  BEARING_A,
  BEARING_B,
  DRIVETRAIN_ETA,
  getLowestGearRatio,
  GRAVITY,
  MAX_DIP_SPEED_MS,
  MIN_SOLVED_SPEED_MS,
  POSTURE_MULTIPLIERS,
  WHEEL_DRAG_FW,
  type ClimbingPosture,
  type RiderPhysicsInput,
} from "./types";

// Module-local copies prevent Vite/Vitest ESM Proxy getter overhead inside inner loops.
const GRAVITY_VAL = GRAVITY;
const ETA_VAL = DRIVETRAIN_ETA;
const WHEEL_DRAG_FW_VAL = WHEEL_DRAG_FW;
const BEARING_A_VAL = BEARING_A;
const BEARING_B_VAL = BEARING_B;
const MAX_DIP_SPEED_VAL = MAX_DIP_SPEED_MS;
const MIN_SOLVED_SPEED_VAL = MIN_SOLVED_SPEED_MS;

export interface PrecomputedRiderPhysics {
  totalMassKg: number;
  cdaWithWheelM2: number;
  wheelCircumferenceM: number;
  lowestGearRatio: number;
  lowestChainringT: number;
  ambientTempC: number | null;
  minCadenceRpm: number;
}

/**
 * Computes air density (kg/m³) using the ISA barometric pressure model
 * and either manual ambient temperature or ISA lapse temperature (15 °C - 0.0065 h).
 */
export function computeAirDensity(
  elevM: number,
  ambientTempC?: number | null
): number {
  const h = Math.max(0, elevM);
  const lapseRatio = Math.max(0.01, 1 - (0.0065 * h) / 288.15);
  const pressure = 101325 * Math.pow(lapseRatio, 5.25588);
  const tempK =
    ambientTempC !== null &&
    ambientTempC !== undefined &&
    Number.isFinite(ambientTempC)
      ? ambientTempC + 273.15
      : 288.15 - 0.0065 * h;
  return pressure / (287.058 * Math.max(220, tempK));
}

/**
 * Computes effective aerodynamic drag area CdA (m²) from Du Bois body-surface
 * scaling relative to a 75 kg / 175 cm reference rider in the hoods (0.300 m²).
 */
export function computeCdA(
  weightKg: number,
  heightCm: number,
  posture: ClimbingPosture
): number {
  const hoods =
    0.3 *
    Math.pow(weightKg / 75, 0.425) *
    Math.pow(heightCm / 175, 0.725);
  return hoods * POSTURE_MULTIPLIERS[posture];
}

/**
 * Precomputes rider constants outside the per-segment physics loop.
 */
export function precomputeRiderPhysics(
  rider: RiderPhysicsInput
): PrecomputedRiderPhysics {
  if (!Number.isFinite(rider.weightKg) || rider.weightKg <= 0) {
    throw new RangeError(`weightKg must be > 0, got ${rider.weightKg}`);
  }
  if (!Number.isFinite(rider.heightCm) || rider.heightCm <= 0) {
    throw new RangeError(`heightCm must be > 0, got ${rider.heightCm}`);
  }
  if (!Number.isFinite(rider.bikeWeightKg) || rider.bikeWeightKg < 0) {
    throw new RangeError(
      `bikeWeightKg must be >= 0, got ${rider.bikeWeightKg}`
    );
  }
  if (
    !Number.isFinite(rider.gearing.wheelCircumferenceM) ||
    rider.gearing.wheelCircumferenceM <= 0
  ) {
    throw new RangeError(
      `wheelCircumferenceM must be > 0, got ${rider.gearing.wheelCircumferenceM}`
    );
  }

  const cda = computeCdA(rider.weightKg, rider.heightCm, rider.posture);
  return {
    totalMassKg: rider.weightKg + rider.bikeWeightKg,
    cdaWithWheelM2: cda + WHEEL_DRAG_FW_VAL,
    wheelCircumferenceM: rider.gearing.wheelCircumferenceM,
    lowestGearRatio: getLowestGearRatio(rider.gearing),
    lowestChainringT: rider.gearing.lowestChainringT,
    ambientTempC:
      rider.ambientTempC !== null &&
      rider.ambientTempC !== undefined &&
      Number.isFinite(rider.ambientTempC)
        ? rider.ambientTempC
        : null,
    minCadenceRpm: rider.minCadenceRpm,
  };
}

/**
 * Solves the Martin et al. (1998) cubic power-speed polynomial via 4 Newton-Raphson
 * iterations given precomputed aerodynamic coefficient A, resistive force C, and grade.
 */
export function solveCubicSpeed(
  powerW: number,
  A: number,
  C: number,
  grade: number
): number {
  const D = -ETA_VAL * powerW;

  let v: number;
  if (C > 0) {
    v = Math.min(Math.max((ETA_VAL * powerW) / C, 0.5), MAX_DIP_SPEED_VAL);
  } else {
    // Seed safely to the right of the cubic local minimum so f'(v) > 0 on steep negative dips.
    v = Math.max(10.0, Math.sqrt(-C / A) + 1.0);
  }

  for (let iter = 0; iter < 4; iter++) {
    const f = ((A * v + BEARING_B_VAL) * v + C) * v + D;
    const fp = (3 * A * v + 2 * BEARING_B_VAL) * v + C;
    if (Math.abs(fp) < 1e-9) break;
    v = Math.max(MIN_SOLVED_SPEED_VAL, v - f / fp);
  }

  if (grade < 0 && v > MAX_DIP_SPEED_VAL) {
    v = MAX_DIP_SPEED_VAL;
  }

  return v;
}

/**
 * Solves steady-state cycling speed (m/s) via 4-iteration Newton-Raphson on
 * Martin et al. (1998), capping negative-grade segments at 16.7 m/s (60 km/h).
 */
export function solveSegmentSpeedFast(
  powerW: number,
  grade: number,
  elevM: number,
  crr: number,
  precomputed: PrecomputedRiderPhysics
): number {
  const invHyp = 1 / Math.sqrt(1 + grade * grade);
  const sinT = grade * invHyp;
  const cosT = invHyp;

  const rho = computeAirDensity(elevM, precomputed.ambientTempC);
  const A = 0.5 * rho * precomputed.cdaWithWheelM2;
  const C =
    precomputed.totalMassKg * GRAVITY_VAL * (crr * cosT + sinT) +
    BEARING_A_VAL;

  return solveCubicSpeed(powerW, A, C, grade);
}

/**
 * Convenience wrapper solving steady-state segment speed (m/s) for a RiderPhysicsInput.
 */
export function solveSegmentSpeed(
  powerW: number,
  grade: number,
  elevM: number,
  crr: number,
  rider: RiderPhysicsInput
): number {
  return solveSegmentSpeedFast(
    powerW,
    grade,
    elevM,
    crr,
    precomputeRiderPhysics(rider)
  );
}

/**
 * Computes required crank power (W) to sustain speedMs on a given grade, elevation, and Crr.
 */
export function powerForSpeed(
  speedMs: number,
  grade: number,
  elevM: number,
  crr: number,
  rider: RiderPhysicsInput | PrecomputedRiderPhysics
): number {
  const pre =
    "cdaWithWheelM2" in rider ? rider : precomputeRiderPhysics(rider);
  const invHyp = 1 / Math.sqrt(1 + grade * grade);
  const sinT = grade * invHyp;
  const cosT = invHyp;

  const rho = computeAirDensity(elevM, pre.ambientTempC);
  const aero = 0.5 * rho * pre.cdaWithWheelM2 * speedMs * speedMs;
  const gravRoll = pre.totalMassKg * GRAVITY_VAL * (crr * cosT + sinT);
  const bearing = BEARING_A_VAL + BEARING_B_VAL * speedMs;
  return (speedMs * (aero + gravRoll + bearing)) / ETA_VAL;
}

/**
 * Computes VAM (vertical meters per hour) from ground speed (m/s) and grade fraction.
 */
export function computeVam(speedMs: number, grade: number): number {
  return (3600 * speedMs * grade) / Math.sqrt(1 + grade * grade);
}

/**
 * Converts ground speed (m/s) to pedaling cadence (RPM) for a wheel circumference and gear ratio.
 */
export function speedToRpm(
  speedMs: number,
  wheelCircumferenceM: number,
  gearRatio: number
): number {
  return (60 * speedMs) / (wheelCircumferenceM * gearRatio);
}

/**
 * Computes minimum ground speed (m/s) required to sustain minCadenceRpm in the lowest gear.
 */
export function minViableSpeedMs(
  minCadenceRpm: number,
  wheelCircumferenceM: number,
  gearRatio: number
): number {
  return (minCadenceRpm * wheelCircumferenceM * gearRatio) / 60;
}
