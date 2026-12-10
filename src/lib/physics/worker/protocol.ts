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

export type PhysicsWorkerRequest =
  | {
      type: "SET_CLIMBS";
      requestId: number;
      climbs: Array<Climb | ClimbWithDistance>;
    }
  | {
      type: "FILTER_ATTRIBUTES";
      requestId: number;
      filter: AttributeFilter;
      sortBy?: AttributeSortBy;
    }
  | {
      type: "EVALUATE_EFFORT";
      requestId: number;
      rider: RiderPhysicsInput;
      effort: TargetEffort;
      options?: EffortSearchOptions;
    }
  | {
      type: "EVALUATE_SINGLE";
      requestId: number;
      climbId: string;
      rider: RiderPhysicsInput;
      effort: TargetEffort;
      options?: EvaluateClimbOptions;
    };

export type PhysicsWorkerResponse =
  | {
      type: "SET_CLIMBS_ACK";
      requestId: number;
      count: number;
    }
  | {
      type: "FILTER_ATTRIBUTES_RESULT";
      requestId: number;
      climbs: ClimbWithDistance[];
      elapsedMs: number;
    }
  | {
      type: "EVALUATE_EFFORT_RESULT";
      requestId: number;
      result: EffortEvaluationBatchResult;
    }
  | {
      type: "EVALUATE_SINGLE_RESULT";
      requestId: number;
      evaluation: ClimbEffortEvaluation;
    }
  | {
      type: "ERROR";
      requestId: number;
      message: string;
    };

export interface WorkerLike {
  postMessage(message: PhysicsWorkerRequest): void;
  addEventListener(
    type: "message",
    listener: (event: MessageEvent<PhysicsWorkerResponse>) => void
  ): void;
  addEventListener(
    type: "error",
    listener: (event: ErrorEvent) => void
  ): void;
  removeEventListener(
    type: "message",
    listener: (event: MessageEvent<PhysicsWorkerResponse>) => void
  ): void;
  removeEventListener(
    type: "error",
    listener: (event: ErrorEvent) => void
  ): void;
  terminate(): void;
}
