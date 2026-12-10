import { describe, expect, it } from "vitest";
import {
  computeAirDensity,
  computeCdA,
  computeVam,
  evaluateClimb,
  MAX_DIP_SPEED_MS,
  minViableSpeedMs,
  powerForSpeed,
  solveSegmentSpeed,
  speedToRpm,
  TIRE_CIRCUMFERENCE_PRESETS,
  type RiderPhysicsInput,
} from "@/lib/physics";
import { makeStageClimb } from "./test-helpers";

const BASE_RIDER: RiderPhysicsInput = {
  weightKg: 70,
  heightCm: 178,
  bikeWeightKg: 8.5,
  minCadenceRpm: 65,
  gearing: {
    lowestChainringT: 34,
    largestCogT: 30,
    wheelCircumferenceM: TIRE_CIRCUMFERENCE_PRESETS["700x28c"],
  },
  posture: "tops",
  ambientTempC: null,
};

describe("Martin et al. (1998) cycling physics solver", () => {
  it("computes ISA air density across elevations and manual ambient temperature", () => {
    expect(computeAirDensity(0)).toBeCloseTo(1.225, 3);
    expect(computeAirDensity(1000)).toBeCloseTo(1.1116, 3);
    expect(computeAirDensity(1500)).toBeCloseTo(1.058, 3);
    expect(computeAirDensity(2000)).toBeCloseTo(1.0065, 3);
    expect(computeAirDensity(2500)).toBeCloseTo(0.9568, 3);
    expect(computeAirDensity(2000, 20)).toBeCloseTo(0.9447, 3);
    expect(computeAirDensity(-100)).toBeCloseTo(1.225, 3);
  });

  it("computes Du Bois CdA scaled by posture", () => {
    const hoodsRef = computeCdA(75, 175, "hoods");
    expect(hoodsRef).toBeCloseTo(0.3, 6);

    const topsRider = computeCdA(70, 178, "tops");
    const hoodsRider = computeCdA(70, 178, "hoods");
    const dropsRider = computeCdA(70, 178, "drops");

    expect(topsRider / hoodsRider).toBeCloseTo(1.15, 6);
    expect(dropsRider / hoodsRider).toBeCloseTo(0.9, 6);
    expect(topsRider).toBeCloseTo(0.3391, 3);
  });

  it("matches Worked Example A (8% smooth asphalt @ 280 W) and round-trips powerForSpeed", () => {
    const v = solveSegmentSpeed(280, 0.08, 1000, 0.004, BASE_RIDER);
    expect(v).toBeCloseTo(4.0402, 2);

    const vam = computeVam(v, 0.08);
    expect(vam).toBeCloseTo(1160, -1);

    const rpm = speedToRpm(v, 2.136, 34 / 30);
    expect(rpm).toBeCloseTo(100.1, 0);

    const pCheck = powerForSpeed(v, 0.08, 1000, 0.004, BASE_RIDER);
    expect(Math.abs(pCheck - 280)).toBeLessThan(1e-4);
  });

  it("matches Worked Example B (14% loose gravel @ 280 W) cadence failure on 34/30 vs pass on 40/44", () => {
    const gravelRiderRoad: RiderPhysicsInput = {
      ...BASE_RIDER,
      gearing: {
        lowestChainringT: 34,
        largestCogT: 30,
        wheelCircumferenceM: TIRE_CIRCUMFERENCE_PRESETS["700x40c"],
      },
    };
    const v = solveSegmentSpeed(280, 0.14, 1000, 0.014, gravelRiderRoad);
    expect(v).toBeCloseTo(2.308, 2);

    const vMinRoad = minViableSpeedMs(65, 2.2, 34 / 30);
    expect(v).toBeLessThan(vMinRoad);
    expect(speedToRpm(v, 2.2, 34 / 30)).toBeCloseTo(55.5, 0);

    const vMinGravel = minViableSpeedMs(65, 2.2, 40 / 44);
    expect(v).toBeGreaterThan(vMinGravel);
    expect(speedToRpm(v, 2.2, 40 / 44)).toBeCloseTo(69.2, 0);
  });

  it("caps speed at 16.7 m/s (60 km/h) on negative-grade brief dips without Newton divergence", () => {
    const vMildDip = solveSegmentSpeed(260, -0.04, 800, 0.0045, BASE_RIDER);
    expect(Number.isFinite(vMildDip)).toBe(true);
    expect(vMildDip).toBeGreaterThan(10);
    expect(vMildDip).toBeLessThanOrEqual(MAX_DIP_SPEED_MS);

    const vSteepDip = solveSegmentSpeed(260, -0.1, 800, 0.0045, BASE_RIDER);
    expect(Number.isFinite(vSteepDip)).toBe(true);
    expect(vSteepDip).toBe(MAX_DIP_SPEED_MS);
  });

  it("reproduces #10 Colle della Lombarda and Colle Fauniera reference rides within ~2% moving time and realistic Fauniera cadence", () => {
    const lombarda = makeStageClimb({
      id: "fr-it-colle-della-lombarda",
      name: "Colle della Lombarda",
      startElevM: 836,
      stages: [
        { lenM: 6000, grade: 0.022 },
        { lenM: 6200, grade: 0.085 },
        { lenM: 700, grade: -0.0414 },
        { lenM: 6500, grade: 0.084 },
        { lenM: 5000, grade: 0.0672 },
      ],
      surface: "paved",
      crr: 0.0045,
    });
    expect(lombarda.lengthM).toBe(24400);
    expect(lombarda.gainM).toBeCloseTo(1541, -1);

    const lombardaRider: RiderPhysicsInput = {
      weightKg: 74,
      heightCm: 178,
      bikeWeightKg: 11.4,
      minCadenceRpm: 60,
      gearing: {
        lowestChainringT: 34,
        largestCogT: 30,
        wheelCircumferenceM: 2.136,
      },
      posture: "tops",
      ambientTempC: 23.4,
    };

    const lombardaEval = evaluateClimb(lombarda, lombardaRider, {
      powerLowW: 236.2,
      powerHighW: 236.2,
      durationMin: 109.2,
    });
    const lombardaActualS = 1 * 3600 + 49 * 60 + 12;
    const lombardaErrPct =
      Math.abs(lombardaEval.window.timeMidS - lombardaActualS) /
      lombardaActualS;
    expect(lombardaErrPct).toBeLessThan(0.025);

    const fauniera = makeStageClimb({
      id: "it-piedmont-colle-fauniera",
      name: "Colle Fauniera (da Demonte)",
      startElevM: 731,
      stages: [
        { lenM: 10000, grade: 0.015 },
        { lenM: 700, grade: -0.0728 },
        { lenM: 7500, grade: 0.095 },
        { lenM: 1200, grade: 0.129 },
        { lenM: 7975, grade: 0.0985 },
      ],
      surface: "paved",
      crr: 0.0045,
    });
    expect(fauniera.lengthM).toBe(27375);

    const faunieraRider: RiderPhysicsInput = {
      weightKg: 73,
      heightCm: 178,
      bikeWeightKg: 9.3,
      minCadenceRpm: 50,
      gearing: {
        lowestChainringT: 34,
        largestCogT: 30,
        wheelCircumferenceM: 2.136,
      },
      posture: "tops",
      ambientTempC: 25.5,
    };

    const faunieraEval = evaluateClimb(fauniera, faunieraRider, {
      powerLowW: 222.5,
      powerHighW: 222.5,
      durationMin: 132.3,
    });
    const faunieraActualS = 2 * 3600 + 12 * 60 + 18;
    const faunieraErrPct =
      Math.abs(faunieraEval.window.timeMidS - faunieraActualS) /
      faunieraActualS;
    expect(faunieraErrPct).toBeLessThan(0.025);

    expect(faunieraEval.steepest.steepest100mGradePct).toBeCloseTo(12.9, 1);
    expect(faunieraEval.steepest.steepest100mRpm).toBeGreaterThanOrEqual(50);
    expect(faunieraEval.steepest.steepest100mRpm).toBeLessThanOrEqual(58);
  });
});
