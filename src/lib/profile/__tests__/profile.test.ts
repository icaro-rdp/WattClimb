import { describe, expect, it } from "vitest";
import {
  areProfilesSemanticallyEqual,
  BIKE_TYPE_CONFIG,
  buildProfileExportPayload,
  createDefaultRiderProfile,
  getMissingBiometrics,
  hasAnyProfileData,
  isBikeBiometricsComplete,
  isRiderBiometricsComplete,
  isRiderProfileComplete,
  parseRiderProfile,
  resolveWheelCircumference,
  RIDER_PROFILE_SCHEMA_VERSION,
  serializeProfileExport,
  toRiderPhysicsInput,
} from "@/lib/profile";

describe("RiderProfile Zod schema and helpers", () => {
  it("creates canonical v1 defaults with 4 blank biometrics and expected operational/advanced defaults", () => {
    const profile = createDefaultRiderProfile("imperial");
    expect(profile.schemaVersion).toBe(RIDER_PROFILE_SCHEMA_VERSION);
    expect(profile.weightKg).toBeNull();
    expect(profile.heightCm).toBeNull();
    expect(profile.bikeWeightKg).toBeNull();
    expect(profile.ftpW).toBeNull();
    expect(profile.minCadenceRpm).toBe(70);
    expect(profile.defaultSurface).toBe("paved");
    expect(profile.includeUnverifiedSurface).toBe(true);
    expect(profile.unitSystem).toBe("imperial");
    expect(profile.gearing).toEqual({
      bikeType: "road",
      lowestChainringT: 34,
      largestCogT: 30,
      tireSize: "700x28c",
      wheelCircumferenceM: 2.136,
      customChainring: false,
      customCog: false,
    });
    expect(profile.posture).toBe("tops");
    expect(profile.ambientTempC).toBeNull();

    expect(isRiderProfileComplete(profile)).toBe(false);
    expect(isRiderBiometricsComplete(profile)).toBe(false);
    expect(isBikeBiometricsComplete(profile)).toBe(false);
    expect(hasAnyProfileData(profile)).toBe(false);
    expect(getMissingBiometrics(profile)).toEqual([
      "weightKg",
      "heightCm",
      "bikeWeightKg",
      "ftpW",
    ]);
  });

  it("supports legacy v1 payloads without bikeType and Gravel/MTB wheel presets", () => {
    const legacyPayload = {
      ...createDefaultRiderProfile("metric"),
      gearing: {
        lowestChainringT: 34,
        largestCogT: 30,
        tireSize: "700x28c",
        wheelCircumferenceM: 2.136,
      },
    };
    const parsedLegacy = parseRiderProfile(legacyPayload);
    expect(parsedLegacy?.gearing.bikeType).toBe("road");
    expect(parsedLegacy?.gearing.customChainring).toBe(false);
    expect(parsedLegacy?.gearing.customCog).toBe(false);

    const customGearing = parseRiderProfile({
      ...createDefaultRiderProfile("metric"),
      gearing: {
        bikeType: "road",
        lowestChainringT: 34,
        largestCogT: 30,
        tireSize: "700x28c",
        wheelCircumferenceM: 2.136,
        customChainring: true,
        customCog: true,
      },
    });
    expect(customGearing?.gearing.customChainring).toBe(true);
    expect(customGearing?.gearing.customCog).toBe(true);

    const mtb = parseRiderProfile({
      ...createDefaultRiderProfile("metric"),
      gearing: {
        bikeType: "mtb",
        ...BIKE_TYPE_CONFIG.mtb.defaults,
      },
    });
    expect(mtb?.gearing.tireSize).toBe("29x2.25");
    expect(BIKE_TYPE_CONFIG.mtb.wheelDiameters).toEqual([
      "26",
      "27.5",
      "29",
      "32",
    ]);
    expect(resolveWheelCircumference("650bx47", 2.1)).toBe(2.105);
    expect(resolveWheelCircumference("650cx25", 2.1)).toBe(1.952);
    expect(resolveWheelCircumference("29x2.25", 2.1)).toBe(2.288);
    expect(resolveWheelCircumference("29x2.6", 2.1)).toBe(2.355);
    expect(resolveWheelCircumference("32x2.25", 2.1)).toBe(2.5);
    expect(resolveWheelCircumference("32x2.4", 2.1)).toBe(2.525);
    expect(resolveWheelCircumference("32x2.6", 2.1)).toBe(2.555);
    expect(resolveWheelCircumference("27.5x2.4", 2.1)).toBe(2.21);
    expect(resolveWheelCircumference("26x2.1", 2.1)).toBe(2.068);

    const customSmallWheel = parseRiderProfile({
      ...createDefaultRiderProfile("metric"),
      gearing: {
        bikeType: "mtb",
        lowestChainringT: 32,
        largestCogT: 52,
        tireSize: "custom",
        wheelCircumferenceM: 1.55,
      },
    });
    expect(customSmallWheel?.gearing.wheelCircumferenceM).toBe(1.55);

    const customLargeWheel = parseRiderProfile({
      ...createDefaultRiderProfile("metric"),
      gearing: {
        bikeType: "mtb",
        lowestChainringT: 32,
        largestCogT: 52,
        tireSize: "custom",
        wheelCircumferenceM: 2.75,
      },
    });
    expect(customLargeWheel?.gearing.wheelCircumferenceM).toBe(2.75);

    for (const cfg of Object.values(BIKE_TYPE_CONFIG)) {
      const frontTeeth = cfg.frontPresets.map((p) => p.teeth);
      const rearTeeth = cfg.rearPresets.map((p) => p.teeth);
      expect(new Set(frontTeeth).size).toBe(frontTeeth.length);
      expect(new Set(rearTeeth).size).toBe(rearTeeth.length);
    }
  });

  it("enforces biometric, cadence, gearing, and temperature bounds", () => {
    const base = createDefaultRiderProfile("metric");

    expect(parseRiderProfile({ ...base, weightKg: 29 })).toBeNull();
    expect(parseRiderProfile({ ...base, weightKg: 201 })).toBeNull();
    expect(parseRiderProfile({ ...base, heightCm: 119 })).toBeNull();
    expect(parseRiderProfile({ ...base, heightCm: 231 })).toBeNull();
    expect(parseRiderProfile({ ...base, bikeWeightKg: 3.5 })).toBeNull();
    expect(parseRiderProfile({ ...base, bikeWeightKg: 36 })).toBeNull();
    expect(parseRiderProfile({ ...base, ftpW: 49 })).toBeNull();
    expect(parseRiderProfile({ ...base, ftpW: 601 })).toBeNull();
    expect(parseRiderProfile({ ...base, minCadenceRpm: 39 })).toBeNull();
    expect(parseRiderProfile({ ...base, minCadenceRpm: 101 })).toBeNull();
    expect(parseRiderProfile({ ...base, ambientTempC: -16 })).toBeNull();
    expect(parseRiderProfile({ ...base, ambientTempC: 51 })).toBeNull();
    expect(
      parseRiderProfile({
        ...base,
        gearing: { ...base.gearing, lowestChainringT: 21 },
      })
    ).toBeNull();
    expect(
      parseRiderProfile({
        ...base,
        gearing: { ...base.gearing, largestCogT: 55 },
      })
    ).toBeNull();
    expect(parseRiderProfile({ ...base, extraUnknownField: true })).toBeNull();
  });

  it("validates complete profiles and converts cleanly to RiderPhysicsInput", () => {
    const complete = parseRiderProfile({
      ...createDefaultRiderProfile("metric"),
      weightKg: 70,
      heightCm: 178,
      bikeWeightKg: 8.2,
      ftpW: 280,
      posture: "hoods",
      ambientTempC: 18,
    });

    expect(complete).not.toBeNull();
    if (!complete || !isRiderProfileComplete(complete)) {
      throw new Error("Expected complete profile");
    }

    expect(hasAnyProfileData(complete)).toBe(true);
    expect(getMissingBiometrics(complete)).toEqual([]);

    const physics = toRiderPhysicsInput(complete);
    expect(physics).toEqual({
      weightKg: 70,
      heightCm: 178,
      bikeWeightKg: 8.2,
      minCadenceRpm: 70,
      gearing: {
        lowestChainringT: 34,
        largestCogT: 30,
        wheelCircumferenceM: 2.136,
      },
      posture: "hoods",
      ambientTempC: 18,
    });
  });

  it("compares semantic equality ignoring updatedAt timestamps and builds GDPR JSON export", () => {
    const a = {
      ...createDefaultRiderProfile("metric"),
      weightKg: 68,
      updatedAt: "2026-05-01T10:00:00.000Z",
    };
    const b = {
      ...createDefaultRiderProfile("metric"),
      weightKg: 68,
      updatedAt: "2026-05-01T11:00:00.000Z",
    };
    expect(areProfilesSemanticallyEqual(a, b)).toBe(true);

    const payload = buildProfileExportPayload(
      a,
      new Date("2026-05-01T12:00:00.000Z")
    );
    expect(payload).toEqual({
      app: "WattClimb",
      exportedAt: "2026-05-01T12:00:00.000Z",
      schemaVersion: 1,
      profile: a,
    });
    expect(JSON.parse(serializeProfileExport(a))).toMatchObject({
      app: "WattClimb",
      schemaVersion: 1,
    });
  });
});
