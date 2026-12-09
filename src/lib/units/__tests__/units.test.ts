import { describe, expect, it } from "vitest";
import {
  detectDefaultUnitSystem,
  formatDistanceKm,
  formatElevationM,
  formatHighAltitudeThreshold,
  formatRadiusKm,
} from "@/lib/units";

describe("unit system detection and formatting", () => {
  it("defaults to imperial for en-US / en_US and metric otherwise", () => {
    expect(detectDefaultUnitSystem("en-US")).toBe("imperial");
    expect(detectDefaultUnitSystem("en_US")).toBe("imperial");
    expect(detectDefaultUnitSystem(["en-US", "it-IT"])).toBe("imperial");
    expect(detectDefaultUnitSystem("en-GB")).toBe("metric");
    expect(detectDefaultUnitSystem("it-IT")).toBe("metric");
    expect(detectDefaultUnitSystem([])).toBe("metric");
    expect(detectDefaultUnitSystem(null)).toBe("metric");
  });

  it("formats distances, radii, elevation, and altitude thresholds in Metric and Imperial", () => {
    expect(formatDistanceKm(10, "metric")).toBe("10.0 km");
    expect(formatDistanceKm(10, "imperial")).toBe("6.2 mi");

    expect(formatRadiusKm(25, "metric")).toBe("25 km");
    expect(formatRadiusKm(25, "imperial")).toBe("16 mi");

    expect(formatElevationM(1000, "metric")).toBe("1000 m");
    expect(formatElevationM(1000, "imperial")).toBe("3281 ft");

    expect(formatHighAltitudeThreshold("metric", "en")).toBe("> 1,500 m");
    expect(formatHighAltitudeThreshold("metric", "it")).toBe("> 1.500 m");
    expect(formatHighAltitudeThreshold("imperial", "en")).toBe("> 4,920 ft");
    expect(formatHighAltitudeThreshold("imperial", "it")).toBe("> 4.920 ft");
  });
});
