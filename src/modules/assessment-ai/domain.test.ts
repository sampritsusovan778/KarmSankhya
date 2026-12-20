import { describe, expect, it } from "vitest";
import {
  canResolveProctoringStatus,
  canTransitionQuestionStatus,
  computeItemTelemetry,
  createFaceDebounceState,
  deriveCompetencyLevelsFromExam,
  evaluateProctoringStatus,
  isAttemptOvertime,
  resolveNextProctoringStatus,
  shouldCountFocusViolation,
  shuffleQuestionIds,
  stepFaceDebounce,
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

describe("assessment-ai domain: evaluateProctoringStatus", () => {
  it("classifies CLEAN, FLAGGED, and AUTO_SUBMITTED and withholds evidence on termination", () => {
    expect(evaluateProctoringStatus([]).status).toBe("CLEAN");

    const flagged = evaluateProctoringStatus([
      { type: "TAB_SWITCH", timestamp: "2026-12-19T00:00:00Z", detail: "left tab" },
    ]);
    expect(flagged.status).toBe("FLAGGED");
    expect(flagged.shouldWithholdEvidence).toBe(false);

    const terminated = evaluateProctoringStatus([
      { type: "TAB_SWITCH", timestamp: "2026-12-19T00:00:00Z", detail: "1" },
      { type: "FULLSCREEN_EXIT", timestamp: "2026-12-19T00:00:05Z", detail: "2" },
      { type: "NO_FACE", timestamp: "2026-12-19T00:00:15Z", detail: "3" },
    ]);
    expect(terminated.status).toBe("AUTO_SUBMITTED");
    expect(terminated.violationCount).toBe(3);
    expect(terminated.shouldWithholdEvidence).toBe(true);
  });
});

describe("assessment-ai domain: VidyaSathi proctoring integrity helpers", () => {
  it("shuffles question order without losing or duplicating IDs", () => {
    const ids = ["q1", "q2", "q3", "q4", "q5"];
    const shuffled = shuffleQuestionIds(ids, () => 0.25);
    expect(shuffled).toHaveLength(ids.length);
    expect(new Set(shuffled)).toEqual(new Set(ids));
  });

  it("catches overtime submissions beyond durationMinutes + graceSeconds", () => {
    const started = new Date("2026-12-19T10:00:00.000Z");
    const withinGrace = new Date("2026-12-19T10:15:25.000Z"); // 15m 25s
    const expired = new Date("2026-12-19T10:16:00.000Z"); // 16m 00s

    expect(isAttemptOvertime(started, 15, withinGrace, 30).isOvertime).toBe(false);
    expect(isAttemptOvertime(started, 15, expired, 30).isOvertime).toBe(true);
  });

  it("deduplicates single Alt+Tab blur + visibilitychange within 1,500 ms", () => {
    expect(shouldCountFocusViolation(10_000, 10_400, 1500)).toBe(false);
    expect(shouldCountFocusViolation(10_000, 11_600, 1500)).toBe(true);
  });

  it("requires 3 consecutive anomalous face frames and enforces cooldown", () => {
    let state = createFaceDebounceState();

    // Frame 1 & 2 bad -> no alert
    const r1 = stepFaceDebounce(state, "NO_FACE", 1000, 3, 12_000);
    expect(r1.shouldFire).toBe(false);
    state = r1.nextState;

    const r2 = stepFaceDebounce(state, "NO_FACE", 2500, 3, 12_000);
    expect(r2.shouldFire).toBe(false);
    state = r2.nextState;

    // Valid single face resets immediately
    const reset = stepFaceDebounce(state, "OK", 4000, 3, 12_000);
    expect(reset.nextState.consecutiveBad).toBe(0);
    state = reset.nextState;

    // 3 consecutive bad frames -> fires once
    state = stepFaceDebounce(state, "NO_FACE", 5500, 3, 12_000).nextState;
    state = stepFaceDebounce(state, "NO_FACE", 7000, 3, 12_000).nextState;
    const fired = stepFaceDebounce(state, "NO_FACE", 8500, 3, 12_000);
    expect(fired.shouldFire).toBe(true);
    state = fired.nextState;

    // Inside 12s cooldown -> suppressed
    state = stepFaceDebounce(state, "NO_FACE", 10_000, 3, 12_000).nextState;
    state = stepFaceDebounce(state, "NO_FACE", 11_500, 3, 12_000).nextState;
    const suppressed = stepFaceDebounce(state, "NO_FACE", 13_000, 3, 12_000);
    expect(suppressed.shouldFire).toBe(false);
  });
});

describe("assessment-ai domain: flagged attempt resolution validation", () => {
  it("allows resolving only FLAGGED and AUTO_SUBMITTED attempts", () => {
    expect(canResolveProctoringStatus("FLAGGED")).toBe(true);
    expect(canResolveProctoringStatus("AUTO_SUBMITTED")).toBe(true);
    expect(canResolveProctoringStatus("CLEAN")).toBe(false);
    expect(canResolveProctoringStatus("REVIEWED_APPROVED")).toBe(false);
    expect(canResolveProctoringStatus("INVALIDATED")).toBe(false);
  });

  it("maps resolution decisions to REVIEWED_APPROVED / INVALIDATED and rejects invalid states", () => {
    expect(resolveNextProctoringStatus("FLAGGED", "APPROVE_CREDIT")).toBe("REVIEWED_APPROVED");
    expect(resolveNextProctoringStatus("AUTO_SUBMITTED", "INVALIDATE")).toBe("INVALIDATED");
    expect(() => resolveNextProctoringStatus("CLEAN", "APPROVE_CREDIT")).toThrow();
    expect(() => resolveNextProctoringStatus("INVALIDATED", "APPROVE_CREDIT")).toThrow();
  });
});
