import path from "node:path";
import { Worker as NodeWorker } from "node:worker_threads";
import { describe, expect, it, vi } from "vitest";
import type { ClimbWithDistance } from "@/lib/data";
import {
  createPhysicsWorkerHandler,
  PhysicsWorkerClient,
  TIRE_CIRCUMFERENCE_PRESETS,
  WorkerRequestSupersededError,
  type PhysicsWorkerRequest,
  type PhysicsWorkerResponse,
  type RiderPhysicsInput,
  type WorkerLike,
} from "@/lib/physics";
import type { Climb } from "@/lib/schemas";
import { loadFixtureClimbs, loadFixtureEntries } from "./test-helpers";

function createMessageChannelWorker(): WorkerLike {
  const channel = new MessageChannel();
  const handler = createPhysicsWorkerHandler();

  channel.port2.onmessage = (event: MessageEvent<PhysicsWorkerRequest>) => {
    const response = handler.handle(event.data);
    channel.port2.postMessage(response);
  };

  return {
    postMessage(message) {
      channel.port1.postMessage(message);
    },
    addEventListener(type, listener) {
      channel.port1.addEventListener(type, listener as EventListener);
      channel.port1.start();
    },
    removeEventListener(type, listener) {
      channel.port1.removeEventListener(type, listener as EventListener);
    },
    terminate() {
      channel.port1.close();
      channel.port2.close();
    },
  };
}

function createRealThreadWorker(): WorkerLike {
  const srcAlias = path.resolve(process.cwd(), "src");
  const pkgJsonPath = path.resolve(process.cwd(), "package.json");
  const workerScript = `
    const { parentPort, workerData } = require("node:worker_threads");
    const { createJiti } = require("jiti");
    const jiti = createJiti(workerData.pkgJsonPath, { alias: { "@": workerData.srcAlias } });
    let handlerPromise = jiti.import("./src/lib/physics/worker/handler.ts").then((mod) => mod.createPhysicsWorkerHandler());
    parentPort.on("message", async (msg) => {
      const handler = await handlerPromise;
      parentPort.postMessage(handler.handle(msg));
    });
  `;

  const thread = new NodeWorker(workerScript, {
    eval: true,
    workerData: { pkgJsonPath, srcAlias },
  });

  const messageListeners = new Set<
    (event: MessageEvent<PhysicsWorkerResponse>) => void
  >();
  const errorListeners = new Set<(event: ErrorEvent) => void>();

  thread.on("message", (data: PhysicsWorkerResponse) => {
    const ev = { data } as MessageEvent<PhysicsWorkerResponse>;
    for (const listener of messageListeners) listener(ev);
  });
  thread.on("error", (err: Error) => {
    const ev = { message: err.message } as ErrorEvent;
    for (const listener of errorListeners) listener(ev);
  });

  return {
    postMessage(message) {
      thread.postMessage(message);
    },
    addEventListener(type, listener) {
      if (type === "message") {
        messageListeners.add(
          listener as (event: MessageEvent<PhysicsWorkerResponse>) => void
        );
      } else {
        errorListeners.add(listener as (event: ErrorEvent) => void);
      }
    },
    removeEventListener(type, listener) {
      if (type === "message") {
        messageListeners.delete(
          listener as (event: MessageEvent<PhysicsWorkerResponse>) => void
        );
      } else {
        errorListeners.delete(listener as (event: ErrorEvent) => void);
      }
    },
    terminate() {
      void thread.terminate();
      messageListeners.clear();
      errorListeners.clear();
    },
  };
}

const TEST_RIDER: RiderPhysicsInput = {
  weightKg: 70,
  heightCm: 178,
  bikeWeightKg: 8.5,
  minCadenceRpm: 70,
  gearing: {
    lowestChainringT: 34,
    largestCogT: 32,
    wheelCircumferenceM: TIRE_CIRCUMFERENCE_PRESETS["700x28c"],
  },
  posture: "tops",
};

describe("Physics Web Worker protocol, spatial filtering, and 500+ Climb off-thread benchmark", () => {
  it("handles SET_CLIMBS, FILTER_ATTRIBUTES, EVALUATE_EFFORT, EVALUATE_SINGLE, and errors over MessageChannel", async () => {
    const entries = loadFixtureEntries();
    const client = new PhysicsWorkerClient({
      createWorker: createMessageChannelWorker,
    });

    try {
      const count = await client.setClimbs(entries);
      expect(count).toBe(entries.length);

      const attrRes = await client.filterAttributes(
        { surface: "gravel" },
        "longest"
      );
      expect(attrRes.climbs.length).toBeGreaterThanOrEqual(2);
      expect(
        attrRes.climbs.every((entry) => entry.climb.surface === "gravel")
      ).toBe(true);

      const effortRes = await client.evaluateEffort(
        TEST_RIDER,
        { powerLowW: 250, powerHighW: 270, durationMin: 15 },
        { showCadenceLimited: true, sortBy: "best_match" }
      );
      expect(effortRes.stats.totalInput).toBe(entries.length);
      expect(effortRes.results.length).toBeGreaterThan(0);
      expect(effortRes.results[0]!.segments).toBeUndefined();

      const targetId = effortRes.results[0]!.climbId;
      const single = await client.evaluateSingleClimb(targetId, TEST_RIDER, {
        powerLowW: 250,
        powerHighW: 270,
        durationMin: 15,
      });
      expect(single.climbId).toBe(targetId);
      expect(single.segments).toBeDefined();
      expect(single.segments!.distM.length).toBe(
        single.climb.profile.elevDeltaCm.length
      );

      await expect(
        client.evaluateSingleClimb("nonexistent-climb-id", TEST_RIDER, {
          powerLowW: 260,
          powerHighW: 260,
          durationMin: 15,
        })
      ).rejects.toThrow(/not loaded/i);
    } finally {
      client.terminate();
    }
  });

  it("performs spatial Haversine radius filtering inside the worker from raw Climb chunks", async () => {
    const rawClimbs = loadFixtureClimbs();
    const client = new PhysicsWorkerClient({
      createWorker: createMessageChannelWorker,
    });

    try {
      await client.setClimbs(rawClimbs);

      // Lecco/Lombardy center (45.83, 9.30), 25 km radius includes Cornizzolo/Ghisallo/Monte Barro, excludes Tourmalet/Stelvio
      const spatial = { centerLat: 45.83, centerLon: 9.3, radiusKm: 25 };

      const attrRes = await client.filterAttributes({ spatial }, "closest");
      expect(attrRes.climbs.length).toBeGreaterThanOrEqual(6);
      expect(
        attrRes.climbs.every((entry) => entry.distanceKm <= 25)
      ).toBe(true);
      expect(
        attrRes.climbs.some((e) => e.climb.id.includes("tourmalet"))
      ).toBe(false);

      const effortRes = await client.evaluateEffort(
        TEST_RIDER,
        { powerLowW: 260, powerHighW: 260, durationMin: 13 },
        { spatial, sortBy: "closest" }
      );
      expect(effortRes.results.length).toBeGreaterThan(0);
      expect(
        effortRes.results.every((r) => (r.distanceKm ?? Infinity) <= 25)
      ).toBe(true);
    } finally {
      client.terminate();
    }
  });

  it("supersedes stale in-flight effort requests when a newer slider update arrives", async () => {
    const entries = loadFixtureEntries();
    const client = new PhysicsWorkerClient({
      createWorker: createMessageChannelWorker,
    });

    try {
      await client.setClimbs(entries);

      const firstPromise = client.evaluateEffort(TEST_RIDER, {
        powerLowW: 230,
        powerHighW: 230,
        durationMin: 20,
      });
      const secondPromise = client.evaluateEffort(TEST_RIDER, {
        powerLowW: 280,
        powerHighW: 280,
        durationMin: 20,
      });

      await expect(firstPromise).rejects.toBeInstanceOf(
        WorkerRequestSupersededError
      );
      const secondRes = await secondPromise;
      expect(secondRes.results.length).toBeGreaterThan(0);
      expect(secondRes.results[0]!.powerMidW).toBe(280);
    } finally {
      client.terminate();
    }
  });

  it("wires physics.worker.ts global message listener and posts typed responses", async () => {
    let messageHandler: ((ev: MessageEvent<PhysicsWorkerRequest>) => void) | null =
      null;
    const posted: PhysicsWorkerResponse[] = [];

    const origAdd = globalThis.addEventListener;
    const origPost = globalThis.postMessage;

    try {
      globalThis.addEventListener = ((
        type: string,
        listener: EventListenerOrEventListenerObject
      ) => {
        if (type === "message" && typeof listener === "function") {
          messageHandler = listener as (
            ev: MessageEvent<PhysicsWorkerRequest>
          ) => void;
        }
      }) as typeof globalThis.addEventListener;

      globalThis.postMessage = ((msg: PhysicsWorkerResponse) => {
        posted.push(msg);
      }) as typeof globalThis.postMessage;

      vi.resetModules();
      await import("../worker/physics.worker");

      expect(messageHandler).not.toBeNull();
      const entries = loadFixtureEntries();
      messageHandler!({
        data: { type: "SET_CLIMBS", requestId: 1, climbs: entries },
      } as MessageEvent<PhysicsWorkerRequest>);
      messageHandler!({
        data: {
          type: "FILTER_ATTRIBUTES",
          requestId: 2,
          filter: { surface: "cobbles" },
        },
      } as MessageEvent<PhysicsWorkerRequest>);

      expect(posted).toHaveLength(2);
      expect(posted[0]).toEqual({
        type: "SET_CLIMBS_ACK",
        requestId: 1,
        count: entries.length,
      });
      expect(posted[1]!.type).toBe("FILTER_ATTRIBUTES_RESULT");
    } finally {
      globalThis.addEventListener = origAdd;
      globalThis.postMessage = origPost;
    }
  });

  it("falls back cleanly to in-process async execution when global Worker is unavailable", async () => {
    const entries = loadFixtureEntries();
    const client = new PhysicsWorkerClient();

    try {
      const count = await client.setClimbs(entries);
      expect(count).toBe(entries.length);

      const res = await client.evaluateEffort(TEST_RIDER, {
        powerLowW: 260,
        powerHighW: 260,
        durationMin: 20,
      });
      expect(res.results.length).toBeGreaterThan(0);
    } finally {
      client.terminate();
    }
  });

  it("evaluates 600 Climbs off-thread cleanly without blocking the caller event loop", async () => {
    const baseEntries = loadFixtureEntries();
    const scaledEntries: ClimbWithDistance[] = [];

    for (let i = 0; i < 600; i++) {
      const template = baseEntries[i % baseEntries.length]!;
      const climb: Climb = {
        ...template.climb,
        id: `${template.climb.id}-${i}`,
      };
      scaledEntries.push({
        climb,
        distanceKm: (i % 95) + 1,
      });
    }

    const client = new PhysicsWorkerClient({
      createWorker: createRealThreadWorker,
    });

    try {
      const count = await client.setClimbs(scaledEntries);
      expect(count).toBe(600);

      // Warm up worker thread JIT across fixed and range paths
      await client.evaluateEffort(TEST_RIDER, {
        powerLowW: 250,
        powerHighW: 250,
        durationMin: 20,
      });
      await client.evaluateEffort(TEST_RIDER, {
        powerLowW: 255,
        powerHighW: 275,
        durationMin: 20,
      });

      // Verify caller event loop remains unblocked while worker evaluates 600 Climbs
      let timerTicks = 0;
      const ticker = setInterval(() => {
        timerTicks++;
      }, 1);

      const rangeRes = await client.evaluateEffort(TEST_RIDER, {
        powerLowW: 260,
        powerHighW: 280,
        durationMin: 20,
      });
      clearInterval(ticker);

      expect(rangeRes.stats.totalInput).toBe(600);
      expect(rangeRes.results.length).toBeGreaterThan(0);
      expect(rangeRes.stats.elapsedMs).toBeLessThan(100);
      expect(timerTicks).toBeGreaterThanOrEqual(1);

      const fixedRes = await client.evaluateEffort(TEST_RIDER, {
        powerLowW: 270,
        powerHighW: 270,
        durationMin: 20,
      });
      expect(fixedRes.stats.totalInput).toBe(600);
      expect(fixedRes.results.length).toBeGreaterThan(0);
      expect(fixedRes.stats.elapsedMs).toBeLessThan(50);
    } finally {
      client.terminate();
    }
  });
});
