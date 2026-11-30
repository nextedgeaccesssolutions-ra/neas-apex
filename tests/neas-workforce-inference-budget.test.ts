import { describe, expect, it } from "vitest";
import {
  getNeasWorkerRequestTimeout,
  NEAS_WORKER_INFERENCE_BUDGET_MS,
  NEAS_WORKER_MODEL_DISCOVERY_TIMEOUT_MS,
  NEAS_WORKER_REQUEST_TIMEOUT_MS,
} from "@/lib/neas-workforce-inference-budget";

describe("NEAS workforce inference deadline", () => {
  it("keeps one invocation's aggregate inference budget below the 60-second worker limit", () => {
    expect(NEAS_WORKER_INFERENCE_BUDGET_MS).toBeLessThan(60_000);
  });

  it("caps each model attempt at the configured request timeout", () => {
    expect(getNeasWorkerRequestTimeout(60_000, 0)).toBe(NEAS_WORKER_REQUEST_TIMEOUT_MS);
  });

  it("uses only the time remaining for a later fallback attempt", () => {
    expect(getNeasWorkerRequestTimeout(12_000, 10_000)).toBe(2_000);
  });

  it("does not start another request after the shared deadline", () => {
    expect(getNeasWorkerRequestTimeout(9_999, 10_000)).toBe(0);
  });

  it("caps model discovery to its smaller timeout even when more budget remains", () => {
    expect(
      getNeasWorkerRequestTimeout(60_000, 0, NEAS_WORKER_MODEL_DISCOVERY_TIMEOUT_MS),
    ).toBe(NEAS_WORKER_MODEL_DISCOVERY_TIMEOUT_MS);
  });

  it("fails closed for invalid or non-positive timeout inputs", () => {
    expect(getNeasWorkerRequestTimeout(Number.NaN, 0)).toBe(0);
    expect(getNeasWorkerRequestTimeout(10_000, 0, 0)).toBe(0);
  });
});
