/**
 * Bounds aggregate Gemini inference time inside one scheduled worker invocation.
 * The worker's serverless handler is limited to 60 seconds and still needs time
 * for database claim, completion, and audit/heartbeat writes.
 */
export const NEAS_WORKER_INFERENCE_BUDGET_MS = 25_000;
export const NEAS_WORKER_REQUEST_TIMEOUT_MS = 25_000;
export const NEAS_WORKER_MODEL_DISCOVERY_TIMEOUT_MS = 5_000;

/**
 * Returns a safe timeout for the next network request without allowing a
 * sequential model fallback or discovery request to outlive the shared deadline.
 */
export function getNeasWorkerRequestTimeout(
  deadlineAt: number,
  now: number = Date.now(),
  maximumMs: number = NEAS_WORKER_REQUEST_TIMEOUT_MS,
): number {
  if (
    !Number.isFinite(deadlineAt) ||
    !Number.isFinite(now) ||
    !Number.isFinite(maximumMs) ||
    maximumMs <= 0
  ) {
    return 0;
  }

  return Math.max(0, Math.min(Math.floor(deadlineAt - now), Math.floor(maximumMs)));
}
