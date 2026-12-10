import { describe, expect, it } from "vitest";
import type { ClimbWithDistance } from "@/lib/data";
import {
  evaluateClimb,
  evaluateClimbsForEffort,
  TIRE_CIRCUMFERENCE_PRESETS,
  type RiderPhysicsInput,
} from "@/lib/physics";
import { loadFixtureClimbMap, makeStageClimb } from "./test-helpers";

const BASE_RIDER: RiderPhysicsInput = {
  weightKg: 70,
  heightCm: 178,
  bikeWeightKg: 8.5,
  minCadenceRpm: 70,
  gearing: {
    lowestChainringT: 34,
    largestCogT: 30,
    wheelCircumferenceM: TIRE_CIRCUMFERENCE_PRESETS["700x28c"],
  },
  posture: "tops",
};

describe("Effort Window scanner & fixture integration", () => {
  it("enforces rolling 100 m (4-segment) cadence gate while tolerating an isolated 25 m micro-spike", () => {
    const singleSpike = makeStageClimb({
      id: "single-spike",
      stages: [
        { lenM: 1500, grade: 0.06 },
        { lenM: 25, grade: 0.15 },
        { lenM: 1500, grade: 0.06 },
      ],
    });

    const spikeRes = evaluateClimb(singleSpike, BASE_RIDER, {
      powerLowW: 260,
      powerHighW: 260,
      durationMin: 12,
    });
    expect(spikeRes.cadenceLimited).toBe(false);
    expect(spikeRes.status).toBe("matched");

    const sustainedRamp = makeStageClimb({
      id: "sustained-ramp",
      stages: [
        { lenM: 1500, grade: 0.06 },
        { lenM: 100, grade: 0.16 },
        { lenM: 1500, grade: 0.06 },
      ],
    });

    const rampRes = evaluateClimb(sustainedRamp, BASE_RIDER, {
      powerLowW: 260,
      powerHighW: 260,
      durationMin: 12,
    });
    expect(rampRes.cadenceLimited).toBe(true);
    expect(rampRes.status).toBe("cadence_limited");
    expect(rampRes.steepest.isCadenceFeasible).toBe(false);
    expect(rampRes.steepest.deltaPowerW).toBeGreaterThan(0);
    expect(rampRes.steepest.requiredCogT).toBeGreaterThan(30);
  });

  it("keeps steepest-pitch analysis consistent with rolling-100m cadence gate on mixed-grade 100 m pitches", () => {
    // Mixed 100 m pitch: 25 m @ 3% + 75 m @ 14.5% (mean grade 11.625%, harmonic speed slower due to steep 75 m)
    const mixedPitch = makeStageClimb({
      id: "mixed-pitch-100m",
      stages: [
        { lenM: 1500, grade: 0.07 },
        { lenM: 25, grade: 0.03 },
        { lenM: 75, grade: 0.145 },
        { lenM: 1500, grade: 0.07 },
      ],
    });

    // Find a power right at the boundary where harmonic speed fails 70 RPM even though mean-grade would pass
    const rider = BASE_RIDER;
    const evalFail = evaluateClimb(mixedPitch, rider, {
      powerLowW: 245,
      powerHighW: 245,
      durationMin: 12,
    });
    expect(evalFail.cadenceLimited).toBe(true);
    expect(evalFail.steepest.isCadenceFeasible).toBe(false);
    expect(evalFail.steepest.steepest100mRpm).toBeLessThan(70);
    expect(evalFail.steepest.deltaPowerW).toBeGreaterThan(0);

    // Adding steepest.deltaPowerW must guarantee the rolling-100m cadence gate passes
    const evalFixed = evaluateClimb(mixedPitch, rider, {
      powerLowW: 245 + evalFail.steepest.deltaPowerW,
      powerHighW: 245 + evalFail.steepest.deltaPowerW,
      durationMin: 12,
    });
    expect(evalFixed.cadenceLimited).toBe(false);
    expect(evalFixed.steepest.isCadenceFeasible).toBe(true);
  });

  it("evaluates watt range [P_low, P_high] conservatively at P_low while scoring Match Score at P_mid", () => {
    const borderlineClimb = makeStageClimb({
      id: "borderline-range",
      stages: [
        { lenM: 1500, grade: 0.07 },
        { lenM: 200, grade: 0.11 },
        { lenM: 1500, grade: 0.07 },
      ],
    });

    const atMidOnly = evaluateClimb(borderlineClimb, BASE_RIDER, {
      powerLowW: 280,
      powerHighW: 280,
      durationMin: 12,
    });
    expect(atMidOnly.cadenceLimited).toBe(false);

    const rangeEval = evaluateClimb(borderlineClimb, BASE_RIDER, {
      powerLowW: 220,
      powerHighW: 340,
      durationMin: 12,
    });
    expect(rangeEval.isPowerRange).toBe(true);
    expect(rangeEval.powerMidW).toBe(280);
    expect(rangeEval.cadenceLimited).toBe(true);

    // On a feasible climb, Match Score matches fixed-power P_mid score and outputs ordered [P_low, P_high] bands
    const steadyClimb = makeStageClimb({
      id: "steady-range",
      stages: [{ lenM: 4000, grade: 0.07 }],
    });
    const rangeFeasible = evaluateClimb(steadyClimb, BASE_RIDER, {
      powerLowW: 235,
      powerHighW: 285,
      durationMin: 15,
    });
    const fixedMid = evaluateClimb(steadyClimb, BASE_RIDER, {
      powerLowW: 260,
      powerHighW: 260,
      durationMin: 15,
    });

    expect(rangeFeasible.status).toBe("matched");
    expect(rangeFeasible.score.total).toBe(fixedMid.score.total);
    expect(rangeFeasible.score.breakdown).toEqual(fixedMid.score.breakdown);
    expect(rangeFeasible.window.timeHighS).toBeLessThan(
      rangeFeasible.window.timeMidS
    );
    expect(rangeFeasible.window.timeMidS).toBeLessThan(
      rangeFeasible.window.timeLowS
    );
    expect(rangeFeasible.window.avgRpmLow).toBeLessThan(
      rangeFeasible.window.avgRpmMid
    );
    expect(rangeFeasible.window.avgRpmMid).toBeLessThan(
      rangeFeasible.window.avgRpmHigh
    );
  });

  it("selects Full Climb (100%–115%) with 35 executability pts and full_climb badge", () => {
    const fullClimb = makeStageClimb({
      id: "full-climb-exact",
      stages: [{ lenM: 4000, grade: 0.07 }],
    });
    // 4 km @ 7% at 260 W takes ~15.8 min -> matches 15 min within 100%-115%
    const res = evaluateClimb(fullClimb, BASE_RIDER, {
      powerLowW: 260,
      powerHighW: 260,
      durationMin: 15,
    });
    expect(res.status).toBe("matched");
    expect(res.windowType).toBe("full");
    expect(res.score.breakdown.executability).toBe(35);
    expect(res.chips.some((c) => c.kind === "window_full")).toBe(true);
  });

  it("selects Mid-Climb Effort Window with highest Match Score and tie-breaks earliest start", () => {
    // 1) Tie-break earliest start: two equal-score steady sections separated by a dip
    const tieBreakClimb = makeStageClimb({
      id: "mid-climb-tie-break",
      stages: [
        { lenM: 400, grade: 0.16 }, // infeasible base wall
        { lenM: 3500, grade: 0.075 },
        { lenM: 400, grade: -0.03 },
        { lenM: 3500, grade: 0.075 },
      ],
    });

    const tieRes = evaluateClimb(tieBreakClimb, BASE_RIDER, {
      powerLowW: 260,
      powerHighW: 260,
      durationMin: 10,
    });
    expect(tieRes.status).toBe("matched");
    expect(tieRes.windowType).toBe("mid_climb");
    expect(tieRes.window.startDistM).toBe(450);
    expect(tieRes.window.elevLossM).toBe(0);

    // 2) Later higher-scoring window beats earlier choppy/dip window
    const laterBetterClimb = makeStageClimb({
      id: "mid-climb-later-better",
      stages: [
        { lenM: 400, grade: 0.16 }, // infeasible base wall
        { lenM: 1000, grade: 0.095 }, // choppy early section
        { lenM: 400, grade: -0.07 }, // -28 m dip inside early candidate windows
        { lenM: 4000, grade: 0.075 }, // clean, steady upper section
      ],
    });

    const laterRes = evaluateClimb(laterBetterClimb, BASE_RIDER, {
      powerLowW: 260,
      powerHighW: 260,
      durationMin: 10,
    });
    expect(laterRes.status).toBe("matched");
    expect(laterRes.windowType).toBe("mid_climb");
    expect(laterRes.window.startDistM).toBeGreaterThanOrEqual(1800);
    expect(laterRes.window.elevLossM).toBe(0);
    expect(laterRes.score.breakdown.steadiness).toBe(20);
  });

  it("classifies too_short and fullClimbsOnly too_long before cadence_limited", () => {
    // Short 2-min climb with a steep ramp searched against 60 min must be too_short, not cadence_limited
    const shortSteep = makeStageClimb({
      id: "short-with-ramp",
      stages: [
        { lenM: 300, grade: 0.06 },
        { lenM: 200, grade: 0.16 },
      ],
    });
    const resTooShort = evaluateClimb(shortSteep, BASE_RIDER, {
      powerLowW: 260,
      powerHighW: 260,
      durationMin: 60,
    });
    expect(resTooShort.status).toBe("too_short");
    expect(resTooShort.windowType).toBe("too_short");
    expect(resTooShort.cadenceLimited).toBe(false);
    expect(resTooShort.score.total).toBe(0);

    // Long climb (> 115%) with a steep ramp under fullClimbsOnly must be too_long, not cadence_limited
    const longSteep = makeStageClimb({
      id: "long-with-ramp",
      stages: [
        { lenM: 6000, grade: 0.07 },
        { lenM: 200, grade: 0.16 },
        { lenM: 6000, grade: 0.07 },
      ],
    });
    const resTooLong = evaluateClimb(
      longSteep,
      BASE_RIDER,
      { powerLowW: 260, powerHighW: 260, durationMin: 10 },
      { fullClimbsOnly: true }
    );
    expect(resTooLong.status).toBe("too_long");
    expect(resTooLong.windowType).toBe("too_long");
    expect(resTooLong.cadenceLimited).toBe(false);
    expect(resTooLong.score.total).toBe(0);
  });

  it("validates fixture climbs: Cornizzolo gearing what-if, Lissolo near-match, Colma dip, Stelvio window-aware altitude", () => {
    const fixtures = loadFixtureClimbMap();
    const cornizzolo = fixtures.get("it-lombardy-monte-cornizzolo-eupilio")!;
    const lissolo = fixtures.get("it-lombardy-colle-brianza-lissolo")!;
    const colma = fixtures.get("it-lombardy-colma-di-sormano-nesso")!;
    const stelvio = fixtures.get("it-alto-adige-passo-dello-stelvio-prato")!;
    const sormano = fixtures.get("it-lombardy-muro-di-sormano")!;
    const monteBarro = fixtures.get(
      "it-lombardy-monte-barro-strada-bianca"
    )!;

    // 1. Cornizzolo at 260 W with 34/30 fails cadence; upgrading to 34/34 @ 310 W makes it viable
    const cornizzoloFail = evaluateClimb(cornizzolo, BASE_RIDER, {
      powerLowW: 260,
      powerHighW: 260,
      durationMin: 20,
    });
    expect(cornizzoloFail.status).toBe("cadence_limited");
    expect(cornizzoloFail.steepest.requiredCogT).toBeGreaterThan(34);

    const upgradedRider: RiderPhysicsInput = {
      ...BASE_RIDER,
      gearing: {
        lowestChainringT: 34,
        largestCogT: 34,
        wheelCircumferenceM: 2.136,
      },
    };
    const cornizzoloPass = evaluateClimb(cornizzolo, upgradedRider, {
      powerLowW: 310,
      powerHighW: 310,
      durationMin: 15,
    });
    expect(cornizzoloPass.status).toBe("matched");

    // 2. Lissolo (~12:55 @ 260 W) with 14 min target hits 90-99.9% near-match grace band & unverified paved chip
    const lissoloNear = evaluateClimb(lissolo, BASE_RIDER, {
      powerLowW: 260,
      powerHighW: 260,
      durationMin: 14,
    });
    expect(lissoloNear.windowType).toBe("full_near_match");
    expect(
      lissoloNear.chips.some((c) => c.kind === "window_near_match")
    ).toBe(true);
    expect(
      lissoloNear.chips.some((c) => c.kind === "surface_paved_unverified")
    ).toBe(true);

    // 3. Stelvio From-Base 20 min stays below 1,500 m -> summit_only chip & X.X km badge; 60 min crosses > 1,500 m
    const stelvioShort = evaluateClimb(stelvio, BASE_RIDER, {
      powerLowW: 260,
      powerHighW: 260,
      durationMin: 20,
    });
    expect(stelvioShort.windowType).toBe("from_base");
    expect(stelvioShort.altitudeAdvisory?.scope).toBe("summit_only");
    const baseChip = stelvioShort.chips.find(
      (c) => c.kind === "window_from_base"
    );
    expect(baseChip?.text).toMatch(/^First \d+\.\d km from base$/);

    const stelvioLong = evaluateClimb(stelvio, BASE_RIDER, {
      powerLowW: 260,
      powerHighW: 260,
      durationMin: 60,
    });
    expect(stelvioLong.windowType).toBe("from_base");
    expect(stelvioLong.altitudeAdvisory?.scope).toBe("window");

    // 4. Colma di Sormano crosses the -12 m Pian del Tivano dip and discloses it
    const colmaFull = evaluateClimb(colma, BASE_RIDER, {
      powerLowW: 260,
      powerHighW: 260,
      durationMin: 50,
    });
    expect(colmaFull.briefDipM).toBeGreaterThanOrEqual(5);
    expect(colmaFull.chips.some((c) => c.kind === "brief_dip")).toBe(true);

    // 5. Batch evaluateClimbsForEffort filters out cadence-limited by default and surfaces them when toggled
    const batchEntries: ClimbWithDistance[] = [
      { climb: lissolo, distanceKm: 5 },
      { climb: sormano, distanceKm: 12 },
      { climb: monteBarro, distanceKm: 8 },
      { climb: stelvio, distanceKm: 95 },
    ];
    const hidden = evaluateClimbsForEffort(batchEntries, BASE_RIDER, {
      powerLowW: 260,
      powerHighW: 260,
      durationMin: 13,
    });
    expect(hidden.results.some((r) => r.climbId === sormano.id)).toBe(false);
    expect(hidden.stats.cadenceLimitedCount).toBeGreaterThanOrEqual(1);

    const shown = evaluateClimbsForEffort(
      batchEntries,
      BASE_RIDER,
      { powerLowW: 260, powerHighW: 260, durationMin: 13 },
      { showCadenceLimited: true, sortBy: "best_match" }
    );
    expect(shown.results.some((r) => r.climbId === sormano.id)).toBe(true);
    const firstCadenceLimitedIdx = shown.results.findIndex(
      (r) => r.cadenceLimited
    );
    expect(firstCadenceLimitedIdx).toBeGreaterThan(0);
  });
});
