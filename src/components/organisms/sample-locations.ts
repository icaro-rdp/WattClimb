export interface SampleLocation {
  id: "lombardy" | "dolomites" | "pyrenees" | "girona" | "newYork";
  lat: number;
  lon: number;
  inEuropeQuickJump: boolean;
}

export const SAMPLE_LOCATIONS: readonly SampleLocation[] = [
  { id: "lombardy", lat: 45.83, lon: 9.3, inEuropeQuickJump: true },
  { id: "dolomites", lat: 46.53, lon: 10.58, inEuropeQuickJump: true },
  { id: "pyrenees", lat: 42.88, lon: -0.0, inEuropeQuickJump: true },
  { id: "girona", lat: 41.98, lon: 2.82, inEuropeQuickJump: false },
  { id: "newYork", lat: 40.71, lon: -74.0, inEuropeQuickJump: false },
] as const;
