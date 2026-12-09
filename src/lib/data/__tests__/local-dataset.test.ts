import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  isLocalClimbDataRouteEnabled,
  parseClimbDataRoutePath,
  resolveLocalDatasetDir,
} from "@/lib/data/local-dataset";

describe("resolveLocalDatasetDir", () => {
  it("falls back cleanly to fixtures/climb-data when data/pilot and env override are absent", () => {
    const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "wattclimb-ds-"));
    try {
      const resolved = resolveLocalDatasetDir({
        cwd: process.cwd(),
        envDir: "",
      });
      expect(resolved.source).toBe("fixture");
      expect(resolved.dir).toBe(
        path.resolve(process.cwd(), "fixtures", "climb-data")
      );

      // Uses data/pilot when present
      const pilotDir = path.join(tmpRoot, "data", "pilot");
      fs.mkdirSync(pilotDir, { recursive: true });
      fs.writeFileSync(path.join(pilotDir, "manifest.json"), "{}");

      const pilotResolved = resolveLocalDatasetDir({
        cwd: tmpRoot,
        envDir: "",
      });
      expect(pilotResolved).toEqual({ dir: pilotDir, source: "pilot" });

      // CLIMB_DATA_LOCAL_DIR takes precedence over data/pilot
      const customDir = path.join(tmpRoot, "custom");
      fs.mkdirSync(customDir, { recursive: true });
      fs.writeFileSync(path.join(customDir, "manifest.json"), "{}");

      const envResolved = resolveLocalDatasetDir({
        cwd: tmpRoot,
        envDir: "custom",
      });
      expect(envResolved).toEqual({ dir: customDir, source: "env" });
    } finally {
      fs.rmSync(tmpRoot, { recursive: true, force: true });
    }
  });
});

describe("isLocalClimbDataRouteEnabled", () => {
  it("allows dev/test by default, blocks production, and honors explicit opt-in", () => {
    expect(isLocalClimbDataRouteEnabled({ NODE_ENV: "development" })).toBe(true);
    expect(isLocalClimbDataRouteEnabled({ NODE_ENV: "test" })).toBe(true);
    expect(isLocalClimbDataRouteEnabled({ NODE_ENV: "production" })).toBe(false);
    expect(
      isLocalClimbDataRouteEnabled({
        NODE_ENV: "production",
        ALLOW_LOCAL_CLIMB_DATA_ROUTE: "true",
      })
    ).toBe(true);
  });
});

describe("parseClimbDataRoutePath", () => {
  it("accepts manifest.json and valid versioned chunk paths", () => {
    expect(parseClimbDataRoutePath(["manifest.json"])).toEqual({
      kind: "manifest",
    });
    expect(
      parseClimbDataRoutePath([
        "v1",
        "fixture-v1",
        "chunks",
        "85_-1.json.gz",
      ])
    ).toEqual({
      kind: "chunk",
      buildId: "fixture-v1",
      cellKey: "85_-1",
    });
  });

  it("rejects traversal, unexpected segments, and malformed cell keys", () => {
    expect(parseClimbDataRoutePath([])).toBeNull();
    expect(parseClimbDataRoutePath(["..", "package.json"])).toBeNull();
    expect(
      parseClimbDataRoutePath(["v1", "..", "chunks", "91_18.json.gz"])
    ).toBeNull();
    expect(
      parseClimbDataRoutePath(["v1", "fixture-v1", "chunks", "91_18.json"])
    ).toBeNull();
    expect(
      parseClimbDataRoutePath(["v1", "fixture-v1", "chunks", "999_0.json.gz"])
    ).toBeNull();
    expect(
      parseClimbDataRoutePath(["v2", "fixture-v1", "chunks", "91_18.json.gz"])
    ).toBeNull();
  });
});
