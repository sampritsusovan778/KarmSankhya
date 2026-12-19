import { describe, expect, it } from "vitest";
import { canTransitionQuestionStatus, computeItemTelemetry } from "./domain";

describe("assessment-ai domain: SME lifecycle state machine", () => {
  it("forbids direct DRAFT -> ACTIVE transitions", () => {
    expect(canTransitionQuestionStatus("DRAFT", "ACTIVE")).toBe(false);
    expect(canTransitionQuestionStatus("DRAFT", "APPROVED")).toBe(true);
    expect(canTransitionQuestionStatus("APPROVED", "ACTIVE")).toBe(true);
    expect(canTransitionQuestionStatus("ACTIVE", "RETIRED")).toBe(true);
    expect(canTransitionQuestionStatus("RETIRED", "ACTIVE")).toBe(false);
  });
});

describe("assessment-ai domain: item telemetry (p-value & discrimination)", () => {
  it("returns INSUFFICIENT_DATA when fewer than 4 attempts exist", () => {
    const metrics = computeItemTelemetry([
      { questionId: "q1", isCorrect: true, totalScorePercent: 100 },
      { questionId: "q1", isCorrect: false, totalScorePercent: 50 },
    ]);
    expect(metrics[0]?.healthLabel).toBe("INSUFFICIENT_DATA");
    expect(metrics[0]?.difficultyIndex).toBe(0.5);
  });

  it("computes OPTIMAL difficulty and positive discrimination index on discriminating items", () => {
    const metrics = computeItemTelemetry([
      { questionId: "q2", isCorrect: true, totalScorePercent: 95 },
      { questionId: "q2", isCorrect: true, totalScorePercent: 85 },
      { questionId: "q2", isCorrect: false, totalScorePercent: 40 },
      { questionId: "q2", isCorrect: false, totalScorePercent: 25 },
    ]);
    expect(metrics[0]?.difficultyIndex).toBe(0.5);
    expect(metrics[0]?.discriminationIndex).toBe(1);
    expect(metrics[0]?.healthLabel).toBe("OPTIMAL");
  });
});
