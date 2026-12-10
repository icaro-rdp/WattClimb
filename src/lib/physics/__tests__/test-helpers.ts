import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import type { ClimbWithDistance } from "@/lib/data";
import { ChunkSchema, type Climb, type ClimbSurface } from "@/lib/schemas";

export const FIXTURE_CHUNKS_DIR = path.resolve(
  process.cwd(),
  "fixtures",
  "climb-data",
  "v1",
  "fixture-v1",
  "chunks"
);

export function loadFixtureClimbs(): Climb[] {
  const climbs: Climb[] = [];
  for (const file of fs.readdirSync(FIXTURE_CHUNKS_DIR).sort()) {
    if (!file.endsWith(".json.gz")) continue;
    const raw = zlib.gunzipSync(
      fs.readFileSync(path.join(FIXTURE_CHUNKS_DIR, file))
    );
    const chunk = ChunkSchema.parse(JSON.parse(raw.toString("utf-8")));
    climbs.push(...chunk.climbs);
  }
  return climbs;
}

export function loadFixtureClimbMap(): Map<string, Climb> {
  return new Map(loadFixtureClimbs().map((climb) => [climb.id, climb]));
}

export function loadFixtureEntries(): ClimbWithDistance[] {
  return loadFixtureClimbs().map((climb, idx) => ({
    climb,
    distanceKm: 5 + idx * 4,
  }));
}

export function makeStageClimb(params: {
  id: string;
  name?: string;
  startElevM?: number;
  stages: Array<{ lenM: number; grade: number }>;
  surface?: ClimbSurface;
  surfaceInferred?: boolean;
  crr?: number;
}): Climb {
  const stepM = 25;
  const startElevM = params.startElevM ?? 300;
  const startElevCm = Math.round(startElevM * 100);
  let prevCm = startElevCm;
  let exactElevM = startElevM;
  const deltasCm: number[] = [];
  let gainM = 0;
  let lossM = 0;
  let maxElevM = startElevM;

  for (const stage of params.stages) {
    const count = Math.round(stage.lenM / stepM);
    for (let i = 0; i < count; i++) {
      exactElevM += stepM * stage.grade;
      const nextCm = Math.round(exactElevM * 100);
      const dCm = nextCm - prevCm;
      deltasCm.push(dCm);
      if (dCm > 0) gainM += dCm / 100;
      else lossM += -dCm / 100;
      prevCm = nextCm;
      if (nextCm / 100 > maxElevM) maxElevM = nextCm / 100;
    }
  }

  const lengthM = deltasCm.length * stepM;
  const avgGrade = (prevCm - startElevCm) / 100 / lengthM;
  const surface = params.surface ?? "paved";
  const crr =
    params.crr ??
    (surface === "gravel" ? 0.01 : surface === "cobbles" ? 0.015 : 0.0045);

  return {
    id: params.id,
    name: params.name ?? params.id,
    region: "Test Alps",
    baseLat: 45.8,
    baseLon: 9.3,
    summitLat: 45.85,
    summitLon: 9.35,
    lengthM,
    gainM,
    lossM,
    avgGrade,
    maxElevM,
    surface,
    surfaceInferred: params.surfaceInferred ?? false,
    crr,
    steepest100mGrade: Math.max(...params.stages.map((s) => s.grade)),
    steepest1kmGrade: Math.max(...params.stages.map((s) => s.grade)),
    polyline5: "abcd",
    profile: {
      stepM: 25,
      startElevCm,
      elevDeltaCm: deltasCm,
    },
  };
}
