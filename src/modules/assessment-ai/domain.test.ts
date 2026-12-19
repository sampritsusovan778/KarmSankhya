import { describe, expect, it } from "vitest";
import {
  canTransitionQuestionStatus,
  computeItemTelemetry,
  deriveCompetencyLevelsFromExam,
} from "./domain";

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

describe("assessment-ai domain: deriveCompetencyLevelsFromExam", () => {
  it("caps derivedLevel at L2 when fewer than 3 questions are evaluated", () => {
    const derived = deriveCompetencyLevelsFromExam([
      { competencyId: "c-short", isCorrect: true },
      { competencyId: "c-short", isCorrect: true }, // 2/2 = 100% -> capped to L2
      { competencyId: "c-zero", isCorrect: false }, // 0/1 -> L1
    ]);

    const byId = new Map(derived.map((d) => [d.competencyId, d]));
    expect(byId.get("c-short")?.derivedLevel).toBe(2);
    expect(byId.get("c-short")?.cappedByMinItems).toBe(true);
    expect(byId.get("c-zero")?.derivedLevel).toBe(1);
  });

  it("awards L4 when at least 3 questions are answered accurately for the full active set", () => {
    const derived = deriveCompetencyLevelsFromExam(
      [
        { competencyId: "c-full", isCorrect: true },
        { competencyId: "c-full", isCorrect: true },
        { competencyId: "c-full", isCorrect: true },
      ],
      new Map([["c-full", 3]])
    );
    expect(derived[0]?.derivedLevel).toBe(4);
    expect(derived[0]?.cappedByMinItems).toBe(false);

    const incomplete = deriveCompetencyLevelsFromExam(
      [
        { competencyId: "c-full", isCorrect: true },
        { competencyId: "c-full", isCorrect: true },
        { competencyId: "c-full", isCorrect: true },
      ],
      new Map([["c-full", 5]])
    );
    expect(incomplete[0]?.derivedLevel).toBe(2);
    expect(incomplete[0]?.cappedByMinItems).toBe(true);
  });
});
