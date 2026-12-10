import { describe, expect, it } from "vitest";
import type { ClimbWithDistance } from "@/lib/data";
import {
  buildAltitudeAdvisory,
  filterClimbsByAttributes,
  getMatchScoreTier,
  scoreMatch,
} from "@/lib/physics";
import type { Climb } from "@/lib/schemas";

function makeStubClimb(overrides: Partial<Climb> = {}): Climb {
  return {
    id: "stub-climb",
    name: "Stub Climb",
    region: "Lombardy",
    baseLat: 45.8,
    baseLon: 9.2,
    summitLat: 45.85,
    summitLon: 9.25,
    lengthM: 5000,
    gainM: 400,
    lossM: 0,
    avgGrade: 0.08,
    maxElevM: 900,
    surface: "paved",
    surfaceInferred: false,
    crr: 0.0045,
    steepest100mGrade: 0.1,
    steepest1kmGrade: 0.09,
    polyline5: "abcd",
    profile: {
      stepM: 25,
      startElevCm: 50000,
      elevDeltaCm: new Array(200).fill(200),
    },
    ...overrides,
  };
}

describe("Match Score 35/35/20/10 formula & attribute filtering", () => {
  it("awards 100/100 Excellent for a perfect steady explicit paved Full Climb with >= +15 RPM headroom", () => {
    const score = scoreMatch(
      { surface: "paved", surfaceInferred: false },
      "full",
      1.05,
      {
        minRolling100mRpmMid: 85,
        comfortShare: 1,
        gradeStdDevPct: 1.2,
        elevLossM: 0,
      },
      70
    );

    expect(score.breakdown).toEqual({
      executability: 35,
      cadenceFit: 35,
      steadiness: 20,
      surface: 10,
    });
    expect(score.total).toBe(100);
    expect(score.tier).toBe("excellent");
  });

  it("computes exact executability points across Full, From-Base, Mid-Climb, Near-Match, and Too-Short", () => {
    const baseStats = {
      minRolling100mRpmMid: 85,
      comfortShare: 1,
      gradeStdDevPct: 1.0,
      elevLossM: 0,
    };
    const paved = { surface: "paved" as const, surfaceInferred: false };

    expect(
      scoreMatch(paved, "from_base", 1, baseStats, 70).breakdown.executability
    ).toBe(32);
    expect(
      scoreMatch(paved, "mid_climb", 1, baseStats, 70).breakdown.executability
    ).toBe(25);
    expect(
      scoreMatch(paved, "full_near_match", 0.9, baseStats, 70).breakdown
        .executability
    ).toBe(15);
    expect(
      scoreMatch(paved, "full_near_match", 0.95, baseStats, 70).breakdown
        .executability
    ).toBe(22.5);
    expect(
      scoreMatch(paved, "full_near_match", 0.99, baseStats, 70).breakdown
        .executability
    ).toBeCloseTo(28.5, 1);

    const tooShort = scoreMatch(paved, "too_short", 0.5, baseStats, 70);
    expect(tooShort.total).toBe(0);
    expect(tooShort.tier).toBe("marginal");
  });

  it("computes cadence headroom, steadiness/dip penalties, and surface confidence tiers accurately", () => {
    const paved = { surface: "paved" as const, surfaceInferred: false };
    const inferredPaved = { surface: "paved" as const, surfaceInferred: true };
    const gravel = { surface: "gravel" as const, surfaceInferred: false };
    const cobbles = { surface: "cobbles" as const, surfaceInferred: false };

    // Headroom at 0 RPM -> 6 pts; comfortShare 0.5 -> 7.5 pts => 13.5 cadenceFit
    const zeroHeadroom = scoreMatch(
      paved,
      "full",
      1,
      {
        minRolling100mRpmMid: 70,
        comfortShare: 0.5,
        gradeStdDevPct: 1.5,
        elevLossM: 0,
      },
      70
    );
    expect(zeroHeadroom.breakdown.cadenceFit).toBe(13.5);
    expect(zeroHeadroom.breakdown.steadiness).toBe(20);

    // Negative headroom (-10 RPM) -> 0 headroom pts
    const negativeHeadroom = scoreMatch(
      paved,
      "cadence_limited",
      1.1,
      {
        minRolling100mRpmMid: 60,
        comfortShare: 0,
        gradeStdDevPct: 5.5, // (5.5 - 1.5)*2.5 = 10 penalty
        elevLossM: 15, // 15/3 = 5 penalty
      },
      70
    );
    expect(negativeHeadroom.breakdown.cadenceFit).toBe(0);
    expect(negativeHeadroom.breakdown.steadiness).toBe(5);
    expect(negativeHeadroom.breakdown.executability).toBe(35);

    // Penalty caps: stdDev penalty capped at 14, dip penalty capped at 10, steadiness floored at 0
    const cappedPenalties = scoreMatch(
      paved,
      "full",
      1,
      {
        minRolling100mRpmMid: 85,
        comfortShare: 1,
        gradeStdDevPct: 12,
        elevLossM: 45,
      },
      70
    );
    expect(cappedPenalties.breakdown.steadiness).toBe(0);

    // Surface points
    const stats = {
      minRolling100mRpmMid: 85,
      comfortShare: 1,
      gradeStdDevPct: 1.0,
      elevLossM: 0,
    };
    expect(scoreMatch(paved, "full", 1, stats, 70).breakdown.surface).toBe(10);
    expect(
      scoreMatch(inferredPaved, "full", 1, stats, 70).breakdown.surface
    ).toBe(7);
    expect(scoreMatch(gravel, "full", 1, stats, 70).breakdown.surface).toBe(6);
    expect(scoreMatch(cobbles, "full", 1, stats, 70).breakdown.surface).toBe(6);

    // Tier boundaries
    expect(getMatchScoreTier(85)).toBe("excellent");
    expect(getMatchScoreTier(84)).toBe("good");
    expect(getMatchScoreTier(70)).toBe("good");
    expect(getMatchScoreTier(69)).toBe("fair");
    expect(getMatchScoreTier(50)).toBe("fair");
    expect(getMatchScoreTier(49)).toBe("marginal");
  });

  it("distinguishes window vs summit-only > 1,500 m altitude advisory", () => {
    expect(buildAltitudeAdvisory(1400, 1450)).toBeNull();
    expect(buildAltitudeAdvisory(1400, 2758)).toEqual({
      scope: "summit_only",
      summitElevM: 2758,
      windowMaxElevM: 1400,
      estimatedPowerDropPct: 0,
    });
    expect(buildAltitudeAdvisory(2500, 2758)).toEqual({
      scope: "window",
      maxElevM: 2500,
      estimatedPowerDropPct: 5,
    });
  });

  it("filters and sorts climbs cleanly by attributes", () => {
    const entries: ClimbWithDistance[] = [
      {
        distanceKm: 12,
        climb: makeStubClimb({
          id: "c1",
          lengthM: 8000,
          avgGrade: 0.06,
          gainM: 480,
          surface: "paved",
        }),
      },
      {
        distanceKm: 5,
        climb: makeStubClimb({
          id: "c2",
          lengthM: 3000,
          avgGrade: 0.11,
          gainM: 330,
          surface: "gravel",
        }),
      },
      {
        distanceKm: 20,
        climb: makeStubClimb({
          id: "c3",
          lengthM: 12000,
          avgGrade: 0.08,
          gainM: 960,
          surface: "paved",
        }),
      },
    ];

    expect(
      filterClimbsByAttributes(entries, { surface: "paved" }).map(
        (e) => e.climb.id
      )
    ).toEqual(["c1", "c3"]);

    expect(
      filterClimbsByAttributes(
        entries,
        { minLengthM: 4000, maxDistanceKm: 25 },
        "longest"
      ).map((e) => e.climb.id)
    ).toEqual(["c3", "c1"]);

    expect(
      filterClimbsByAttributes(entries, {}, "steepest").map((e) => e.climb.id)
    ).toEqual(["c2", "c3", "c1"]);

    expect(
      filterClimbsByAttributes(entries, {}, "highest_gain").map(
        (e) => e.climb.id
      )
    ).toEqual(["c3", "c1", "c2"]);
  });
});
