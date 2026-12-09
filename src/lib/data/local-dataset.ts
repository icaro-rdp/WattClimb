import fs from "node:fs";
import path from "node:path";
import { BUILD_ID_REGEX, CELL_KEY_REGEX } from "@/lib/schemas";
import { parseCellKey } from "./grid";

export type LocalDatasetSource = "env" | "pilot" | "fixture";

export interface ResolvedLocalDataset {
  dir: string;
  source: LocalDatasetSource;
}

export function isLocalClimbDataRouteEnabled(
  env: { NODE_ENV?: string; ALLOW_LOCAL_CLIMB_DATA_ROUTE?: string } = process.env
): boolean {
  return (
    env.NODE_ENV !== "production" ||
    env.ALLOW_LOCAL_CLIMB_DATA_ROUTE === "true"
  );
}

export function resolveLocalDatasetDir(options?: {
  envDir?: string;
  cwd?: string;
}): ResolvedLocalDataset {
  const cwd = options?.cwd ?? process.cwd();
  const envDir = (options?.envDir ?? process.env.CLIMB_DATA_LOCAL_DIR)?.trim();

  if (envDir) {
    const resolvedEnv = path.isAbsolute(envDir)
      ? envDir
      : path.resolve(cwd, envDir);
    if (fs.existsSync(path.join(resolvedEnv, "manifest.json"))) {
      return { dir: resolvedEnv, source: "env" };
    }
  }

  const pilotDir = path.resolve(cwd, "data", "pilot");
  if (fs.existsSync(path.join(pilotDir, "manifest.json"))) {
    return { dir: pilotDir, source: "pilot" };
  }

  return {
    dir: path.resolve(cwd, "fixtures", "climb-data"),
    source: "fixture",
  };
}

export type ParsedClimbDataRoutePath =
  | { kind: "manifest" }
  | { kind: "chunk"; buildId: string; cellKey: string };

export function parseClimbDataRoutePath(
  segments: string[]
): ParsedClimbDataRoutePath | null {
  if (segments.length === 0) {
    return null;
  }

  for (const segment of segments) {
    if (
      !segment ||
      segment === "." ||
      segment === ".." ||
      segment.includes("/") ||
      segment.includes("\\")
    ) {
      return null;
    }
  }

  if (segments.length === 1 && segments[0] === "manifest.json") {
    return { kind: "manifest" };
  }

  if (
    segments.length === 4 &&
    segments[0] === "v1" &&
    segments[2] === "chunks"
  ) {
    const buildId = segments[1] ?? "";
    const fileName = segments[3] ?? "";

    if (!BUILD_ID_REGEX.test(buildId) || !fileName.endsWith(".json.gz")) {
      return null;
    }

    const cellKey = fileName.slice(0, -".json.gz".length);
    if (!CELL_KEY_REGEX.test(cellKey)) {
      return null;
    }

    try {
      parseCellKey(cellKey);
    } catch {
      return null;
    }

    return { kind: "chunk", buildId, cellKey };
  }

  return null;
}
