import type { ClimbWithDistance } from "@/lib/data";
import type { Climb } from "@/lib/schemas";
import type {
  AttributeFilter,
  AttributeSortBy,
  ClimbEffortEvaluation,
  EffortEvaluationBatchResult,
  EffortSearchOptions,
  EvaluateClimbOptions,
  RiderPhysicsInput,
  TargetEffort,
} from "../types";
import { createPhysicsWorkerHandler } from "./handler";
import type {
  PhysicsWorkerRequest,
  PhysicsWorkerResponse,
  WorkerLike,
} from "./protocol";

export type PhysicsWorkerChannel = "attributes" | "effort" | "single";

export class WorkerRequestSupersededError extends Error {
  constructor(channel: PhysicsWorkerChannel) {
    super(`Physics worker request superseded on channel "${channel}"`);
    this.name = "WorkerRequestSupersededError";
  }
}

export interface PhysicsWorkerClientOptions {
  createWorker?: () => WorkerLike;
}

interface PendingRequest {
  resolve: (response: PhysicsWorkerResponse) => void;
  reject: (err: Error) => void;
  channel?: PhysicsWorkerChannel;
}

function createInProcessFallbackWorker(): WorkerLike {
  const handler = createPhysicsWorkerHandler();
  const messageListeners = new Set<
    (event: MessageEvent<PhysicsWorkerResponse>) => void
  >();
  let terminated = false;

  return {
    postMessage(message) {
      if (terminated) return;
      queueMicrotask(() => {
        if (terminated) return;
        const response = handler.handle(message);
        const event = { data: response } as MessageEvent<PhysicsWorkerResponse>;
        for (const listener of messageListeners) {
          listener(event);
        }
      });
    },
    addEventListener(type, listener) {
      if (type === "message") {
        messageListeners.add(
          listener as (event: MessageEvent<PhysicsWorkerResponse>) => void
        );
      }
    },
    removeEventListener(type, listener) {
      if (type === "message") {
        messageListeners.delete(
          listener as (event: MessageEvent<PhysicsWorkerResponse>) => void
        );
      }
    },
    terminate() {
      terminated = true;
      messageListeners.clear();
    },
  };
}

function defaultWorkerFactory(): WorkerLike {
  if (typeof Worker !== "undefined") {
    return new Worker(new URL("./physics.worker.ts", import.meta.url), {
      type: "module",
    });
  }
  return createInProcessFallbackWorker();
}

/**
 * Typed async client around the WattClimb physics Web Worker.
 * Supports request/response correlation and superseding stale slider/filter requests.
 */
export class PhysicsWorkerClient {
  private readonly createWorker: () => WorkerLike;
  private worker: WorkerLike | null = null;
  private nextRequestId = 1;
  private readonly pending = new Map<number, PendingRequest>();
  private readonly activeByChannel = new Map<PhysicsWorkerChannel, number>();

  constructor(options: PhysicsWorkerClientOptions = {}) {
    this.createWorker = options.createWorker ?? defaultWorkerFactory;
  }

  private readonly onMessage = (
    event: MessageEvent<PhysicsWorkerResponse>
  ): void => {
    const response = event.data;
    const entry = this.pending.get(response.requestId);
    if (!entry) return;

    this.pending.delete(response.requestId);
    if (
      entry.channel &&
      this.activeByChannel.get(entry.channel) === response.requestId
    ) {
      this.activeByChannel.delete(entry.channel);
    }

    if (response.type === "ERROR") {
      entry.reject(new Error(response.message));
      return;
    }

    entry.resolve(response);
  };

  private readonly onError = (event: ErrorEvent): void => {
    const message = event.message || "Physics worker encountered an error";
    const err = new Error(message);
    for (const [id, entry] of this.pending.entries()) {
      this.pending.delete(id);
      entry.reject(err);
    }
    this.activeByChannel.clear();
  };

  private ensureWorker(): WorkerLike {
    if (!this.worker) {
      const worker = this.createWorker();
      worker.addEventListener("message", this.onMessage);
      worker.addEventListener("error", this.onError);
      this.worker = worker;
    }
    return this.worker;
  }

  private sendRequest(
    buildRequest: (requestId: number) => PhysicsWorkerRequest,
    channel?: PhysicsWorkerChannel
  ): Promise<PhysicsWorkerResponse> {
    if (channel) {
      const prevId = this.activeByChannel.get(channel);
      if (prevId !== undefined) {
        const prevEntry = this.pending.get(prevId);
        if (prevEntry) {
          this.pending.delete(prevId);
          prevEntry.reject(new WorkerRequestSupersededError(channel));
        }
        this.activeByChannel.delete(channel);
      }
    }

    const requestId = this.nextRequestId++;
    const worker = this.ensureWorker();
    const request = buildRequest(requestId);

    return new Promise<PhysicsWorkerResponse>((resolve, reject) => {
      this.pending.set(requestId, { resolve, reject, channel });
      if (channel) {
        this.activeByChannel.set(channel, requestId);
      }
      worker.postMessage(request);
    });
  }

  async setClimbs(climbs: Array<Climb | ClimbWithDistance>): Promise<number> {
    const res = await this.sendRequest((requestId) => ({
      type: "SET_CLIMBS",
      requestId,
      climbs,
    }));
    if (res.type !== "SET_CLIMBS_ACK") {
      throw new Error(`Unexpected worker response type: ${res.type}`);
    }
    return res.count;
  }

  async filterAttributes(
    filter: AttributeFilter,
    sortBy?: AttributeSortBy
  ): Promise<{ climbs: ClimbWithDistance[]; elapsedMs: number }> {
    const res = await this.sendRequest(
      (requestId) => ({
        type: "FILTER_ATTRIBUTES",
        requestId,
        filter,
        sortBy,
      }),
      "attributes"
    );
    if (res.type !== "FILTER_ATTRIBUTES_RESULT") {
      throw new Error(`Unexpected worker response type: ${res.type}`);
    }
    return { climbs: res.climbs, elapsedMs: res.elapsedMs };
  }

  async evaluateEffort(
    rider: RiderPhysicsInput,
    effort: TargetEffort,
    options?: EffortSearchOptions
  ): Promise<EffortEvaluationBatchResult> {
    const res = await this.sendRequest(
      (requestId) => ({
        type: "EVALUATE_EFFORT",
        requestId,
        rider,
        effort,
        options,
      }),
      "effort"
    );
    if (res.type !== "EVALUATE_EFFORT_RESULT") {
      throw new Error(`Unexpected worker response type: ${res.type}`);
    }
    return res.result;
  }

  async evaluateSingleClimb(
    climbId: string,
    rider: RiderPhysicsInput,
    effort: TargetEffort,
    options?: EvaluateClimbOptions
  ): Promise<ClimbEffortEvaluation> {
    const res = await this.sendRequest(
      (requestId) => ({
        type: "EVALUATE_SINGLE",
        requestId,
        climbId,
        rider,
        effort,
        options,
      }),
      "single"
    );
    if (res.type !== "EVALUATE_SINGLE_RESULT") {
      throw new Error(`Unexpected worker response type: ${res.type}`);
    }
    return res.evaluation;
  }

  terminate(): void {
    if (this.worker) {
      this.worker.removeEventListener("message", this.onMessage);
      this.worker.removeEventListener("error", this.onError);
      this.worker.terminate();
      this.worker = null;
    }
    for (const [id, entry] of this.pending.entries()) {
      this.pending.delete(id);
      entry.reject(new Error("Physics worker terminated"));
    }
    this.activeByChannel.clear();
  }
}
