import type { ClimbWithDistance } from "@/lib/data";
import type { Climb } from "@/lib/schemas";
import { evaluateClimb, evaluateClimbsForEffort } from "../evaluator";
import { filterClimbsByAttributes } from "../filter";
import type { PhysicsWorkerRequest, PhysicsWorkerResponse } from "./protocol";

export interface PhysicsWorkerHandler {
  handle(request: PhysicsWorkerRequest): PhysicsWorkerResponse;
}

function unwrapClimb(item: Climb | ClimbWithDistance): {
  climb: Climb;
  distanceKm?: number;
} {
  if ("climb" in item && "distanceKm" in item) {
    return item;
  }
  return { climb: item };
}

/**
 * Pure stateful request handler used both inside the browser Web Worker and
 * in unit tests / non-worker fallback environments.
 */
export function createPhysicsWorkerHandler(): PhysicsWorkerHandler {
  let cachedClimbs: Array<Climb | ClimbWithDistance> = [];
  let climbById = new Map<string, { climb: Climb; distanceKm?: number }>();

  return {
    handle(request: PhysicsWorkerRequest): PhysicsWorkerResponse {
      try {
        switch (request.type) {
          case "SET_CLIMBS": {
            cachedClimbs = request.climbs;
            climbById = new Map(
              request.climbs.map((entry) => {
                const unwrapped = unwrapClimb(entry);
                return [unwrapped.climb.id, unwrapped] as const;
              })
            );
            return {
              type: "SET_CLIMBS_ACK",
              requestId: request.requestId,
              count: cachedClimbs.length,
            };
          }

          case "FILTER_ATTRIBUTES": {
            const startMs = performance.now();
            const climbs = filterClimbsByAttributes(
              cachedClimbs,
              request.filter,
              request.sortBy
            );
            return {
              type: "FILTER_ATTRIBUTES_RESULT",
              requestId: request.requestId,
              climbs,
              elapsedMs: performance.now() - startMs,
            };
          }

          case "EVALUATE_EFFORT": {
            const result = evaluateClimbsForEffort(
              cachedClimbs,
              request.rider,
              request.effort,
              request.options
            );
            return {
              type: "EVALUATE_EFFORT_RESULT",
              requestId: request.requestId,
              result,
            };
          }

          case "EVALUATE_SINGLE": {
            const entry = climbById.get(request.climbId);
            if (!entry) {
              return {
                type: "ERROR",
                requestId: request.requestId,
                message: `Climb "${request.climbId}" is not loaded in the physics worker`,
              };
            }
            const evaluation = evaluateClimb(
              entry.climb,
              request.rider,
              request.effort,
              {
                ...request.options,
                includeSegmentSeries:
                  request.options?.includeSegmentSeries ?? true,
              },
              entry.distanceKm
            );
            return {
              type: "EVALUATE_SINGLE_RESULT",
              requestId: request.requestId,
              evaluation,
            };
          }
        }
      } catch (err) {
        return {
          type: "ERROR",
          requestId: request.requestId,
          message: err instanceof Error ? err.message : String(err),
        };
      }
    },
  };
}
