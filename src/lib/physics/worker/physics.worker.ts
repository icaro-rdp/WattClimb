import { createPhysicsWorkerHandler } from "./handler";
import type { PhysicsWorkerRequest, PhysicsWorkerResponse } from "./protocol";

interface WorkerGlobalScopeLike {
  postMessage(message: PhysicsWorkerResponse): void;
  addEventListener(
    type: "message",
    listener: (event: MessageEvent<PhysicsWorkerRequest>) => void
  ): void;
}

const workerSelf = globalThis as unknown as WorkerGlobalScopeLike;
const handler = createPhysicsWorkerHandler();

workerSelf.addEventListener("message", (event) => {
  const response = handler.handle(event.data);
  workerSelf.postMessage(response);
});
