import { describe, expect, it } from "vitest";
import { computeJobFailureTransition, formatPgVectorLiteral } from "./domain";

describe("jobs domain: retry/backoff/DEAD_LETTER transitions", () => {
  const baseTime = new Date("2026-12-19T00:00:00.000Z");

  it("retries with exponential backoff before maxAttempts", () => {
    const first = computeJobFailureTransition({
      currentAttempts: 0,
      maxAttempts: 3,
      errorMessage: "transient timeout",
      now: baseTime,
    });
    expect(first.nextStatus).toBe("PENDING");
    expect(first.attempts).toBe(1);
    expect(first.runAfter.getTime()).toBe(baseTime.getTime() + 30_000);

    const second = computeJobFailureTransition({
      currentAttempts: 1,
      maxAttempts: 3,
      errorMessage: "transient timeout",
      now: baseTime,
    });
    expect(second.nextStatus).toBe("PENDING");
    expect(second.attempts).toBe(2);
    expect(second.runAfter.getTime()).toBe(baseTime.getTime() + 60_000);
  });

  it("moves job to DEAD_LETTER when attempts reach maxAttempts", () => {
    const dead = computeJobFailureTransition({
      currentAttempts: 2,
      maxAttempts: 3,
      errorMessage: "LLM_PROVIDER unconfigured",
      now: baseTime,
    });
    expect(dead.nextStatus).toBe("DEAD_LETTER");
    expect(dead.attempts).toBe(3);
  });

  it("validates pgvector literal dimensions strictly", () => {
    const literal = formatPgVectorLiteral([0.1, 0.2, 0.3], 3);
    expect(literal).toBe("[0.1,0.2,0.3]");
    expect(() => formatPgVectorLiteral([0.1, 0.2], 768)).toThrow();
    expect(() => formatPgVectorLiteral([Number.NaN, 0.2, 0.3], 3)).toThrow();
  });
});
