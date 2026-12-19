import { describe, expect, it } from "vitest";
import { computeGapSummary, scoreDiagnosticAttempt, type BenchmarkTargetInput } from "./gap-domain";
import type { EffectiveCompetencyResult } from "./domain";

const benchmarks: BenchmarkTargetInput[] = [
  {
    benchmarkId: "b1",
    competencyId: "c1",
    competencyCode: "DGOV-101",
    competencyNameEn: "Data Privacy",
    competencyNameHi: "डेटा गोपनीयता",
    domain: "DIGITAL_GOVERNANCE",
    kind: "CURRENT_ROLE",
    targetLevel: 3,
    isMandatory: true,
    divisionCode: null,
  },
  {
    benchmarkId: "b2",
    competencyId: "c2",
    competencyCode: "STAT-201",
    competencyNameEn: "National Accounts",
    competencyNameHi: "राष्ट्रीय लेखा",
    domain: "STATISTICAL",
    kind: "CURRENT_ROLE",
    targetLevel: 4,
    isMandatory: true,
    divisionCode: null,
  },
  {
    benchmarkId: "b3",
    competencyId: "c3",
    competencyCode: "BEHV-201",
    competencyNameEn: "Leadership",
    competencyNameHi: "नेतृत्व",
    domain: "BEHAVIOURAL_MANAGERIAL",
    kind: "CAREER_PROGRESSION",
    targetLevel: 4,
    isMandatory: false,
    divisionCode: null,
  },
];

function eff(partial: Partial<EffectiveCompetencyResult>): EffectiveCompetencyResult {
  return {
    effectiveLevel: null,
    rawScore: null,
    confidence: 0,
    activeEvidenceCount: 0,
    expiredEvidenceCount: 0,
    hasManualOverride: false,
    latestObservedAt: null,
    isLowConfidence: true,
    isExpired: false,
    ...partial,
  };
}

describe("gap-domain: computeGapSummary", () => {
  it("classifies expired, met, and progression gaps accurately", () => {
    const map = new Map<string, EffectiveCompetencyResult>([
      ["c1", eff({ isExpired: true, expiredEvidenceCount: 1 })],
      ["c2", eff({ effectiveLevel: 4, confidence: 0.87, isLowConfidence: false, activeEvidenceCount: 2 })],
      ["c3", eff({ effectiveLevel: 3, confidence: 0.8, isLowConfidence: false, activeEvidenceCount: 1 })],
    ]);

    const summary = computeGapSummary(benchmarks, map);
    expect(summary.totalBenchmarks).toBe(3);
    expect(summary.metCount).toBe(1);
    expect(summary.criticalCount).toBe(1);
    expect(summary.diagnosticRecommendedCount).toBe(1);
    expect(summary.readinessPercent).toBe(33);
    expect(summary.items[0]?.competencyCode).toBe("DGOV-101");
    expect(summary.items[0]?.priority).toBe("CRITICAL");
    expect(summary.items[0]?.needsDiagnostic).toBe(true);
    expect(summary.byLens.CURRENT_ROLE).toEqual({ total: 2, met: 1, gaps: 1 });
    expect(summary.byLens.CAREER_PROGRESSION).toEqual({ total: 1, met: 0, gaps: 1 });
  });
});

describe("gap-domain: scoreDiagnosticAttempt", () => {
  const key = [
    { id: "q1", targetLevel: 1, correctIndex: 0, explanation: "exp1" },
    { id: "q2", targetLevel: 2, correctIndex: 1, explanation: "exp2" },
    { id: "q3", targetLevel: 3, correctIndex: 2, explanation: "exp3" },
  ];

  it("maps 3/3 to L4, 2/3 to L3, 1/3 to L1", () => {
    expect(
      scoreDiagnosticAttempt(key, new Map([["q1", 0], ["q2", 1], ["q3", 2]])).derivedLevel
    ).toBe(4);
    expect(
      scoreDiagnosticAttempt(key, new Map([["q1", 0], ["q2", 1], ["q3", 0]])).derivedLevel
    ).toBe(3);
    expect(
      scoreDiagnosticAttempt(key, new Map([["q1", 0], ["q2", 0], ["q3", 0]])).derivedLevel
    ).toBe(1);
  });

  it("throws on empty question blueprint", () => {
    expect(() => scoreDiagnosticAttempt([], new Map())).toThrow();
  });
});
