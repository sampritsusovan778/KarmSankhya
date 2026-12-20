import { describe, expect, it } from "vitest";
import type { GapItem } from "@/modules/competency/gap-domain";
import {
  buildCompetencyHeatmap,
  buildDomainGapProfile,
  buildHeatmapMatrix,
  buildPriorityDistribution,
  computeTrainingLift,
  detectLowMasteryCourses,
  forecastTpacSeatDemand,
  rankTpacNominationCandidates,
} from "./domain";

function makeGapItem(overrides: Partial<GapItem> = {}): GapItem {
  return {
    benchmarkId: "bm-1",
    competencyId: "comp-1",
    competencyCode: "STAT-101",
    competencyNameEn: "Sample Survey Design",
    competencyNameHi: "नमूना सर्वेक्षण डिज़ाइन",
    domain: "STATISTICAL",
    kind: "CURRENT_ROLE",
    divisionCode: null,
    isMandatory: true,
    targetLevel: 4,
    effectiveLevel: 2,
    confidence: 0.8,
    gapLevels: 2,
    priority: "CRITICAL",
    needsDiagnostic: false,
    diagnosticReason: null,
    isExpired: false,
    isLowConfidence: false,
    ...overrides,
  };
}

describe("analytics domain: heatmap, lift, and TPAC forecast", () => {
  it("aggregates division × domain averages ignoring null levels", () => {
    const cells = buildCompetencyHeatmap([
      { divisionCode: "NAD", domain: "STATISTICAL", effectiveLevel: 4 },
      { divisionCode: "NAD", domain: "STATISTICAL", effectiveLevel: 2 },
      { divisionCode: "NAD", domain: "STATISTICAL", effectiveLevel: null },
    ]);
    expect(cells).toEqual([
      { divisionCode: "NAD", domain: "STATISTICAL", sampleCount: 2, avgLevel: 3 },
    ]);
  });

  it("computes pre/post training lift accurately", () => {
    const lift = computeTrainingLift([
      { baselineLevel: 2, postCourseLevel: 4 },
      { baselineLevel: 3, postCourseLevel: 4 },
    ]);
    expect(lift.avgBaselineLevel).toBe(2.5);
    expect(lift.avgPostLevel).toBe(4);
    expect(lift.avgLiftLevels).toBe(1.5);
  });

  it("forecasts TPAC seat shortfalls against open seats", () => {
    const rows = forecastTpacSeatDemand(
      [
        {
          batchCode: "B1",
          courseTitle: "Sampling",
          competencyCode: "STAT-101",
          seatCapacity: 30,
          seatsBooked: 28,
        },
      ],
      new Map([["STAT-101", 5]])
    );
    expect(rows[0]?.openSeats).toBe(2);
    expect(rows[0]?.shortfall).toBe(3);
  });
});

describe("analytics domain: Phase 13 statistical aggregators", () => {
  it("buildDomainGapProfile returns all 4 FRAC domains with zeros on empty input", () => {
    const profile = buildDomainGapProfile([]);
    expect(profile).toHaveLength(4);
    expect(profile.map((r) => r.domain)).toEqual([
      "STATISTICAL",
      "TECHNICAL",
      "DIGITAL_GOVERNANCE",
      "BEHAVIOURAL_MANAGERIAL",
    ]);
    for (const row of profile) {
      expect(row.avgTargetLevel).toBe(0);
      expect(row.avgEffectiveLevel).toBe(0);
      expect(row.avgConfidencePct).toBe(0);
      expect(row.metCount).toBe(0);
      expect(row.gapCount).toBe(0);
      expect(row.benchmarkCount).toBe(0);
    }
  });

  it("buildDomainGapProfile averages levels and confidence accurately across missing domains and null evidence", () => {
    const profile = buildDomainGapProfile([
      makeGapItem({
        benchmarkId: "b1",
        domain: "STATISTICAL",
        targetLevel: 4,
        effectiveLevel: 3,
        confidence: 0.9,
        gapLevels: 1,
        priority: "HIGH",
      }),
      makeGapItem({
        benchmarkId: "b2",
        domain: "STATISTICAL",
        targetLevel: 3,
        effectiveLevel: null,
        confidence: 0,
        gapLevels: 3,
        priority: "CRITICAL",
      }),
      makeGapItem({
        benchmarkId: "b3",
        domain: "TECHNICAL",
        targetLevel: 2,
        effectiveLevel: 2,
        confidence: 0.85,
        gapLevels: 0,
        priority: "MET",
      }),
    ]);

    const stat = profile.find((r) => r.domain === "STATISTICAL");
    const tech = profile.find((r) => r.domain === "TECHNICAL");
    const dig = profile.find((r) => r.domain === "DIGITAL_GOVERNANCE");
    const beh = profile.find((r) => r.domain === "BEHAVIOURAL_MANAGERIAL");

    expect(stat).toEqual({
      domain: "STATISTICAL",
      avgTargetLevel: 3.5,
      avgEffectiveLevel: 1.5,
      avgConfidencePct: 45,
      metCount: 0,
      gapCount: 2,
      benchmarkCount: 2,
    });
    expect(tech).toEqual({
      domain: "TECHNICAL",
      avgTargetLevel: 2,
      avgEffectiveLevel: 2,
      avgConfidencePct: 85,
      metCount: 1,
      gapCount: 0,
      benchmarkCount: 1,
    });
    expect(dig?.benchmarkCount).toBe(0);
    expect(beh?.benchmarkCount).toBe(0);
  });

  it("buildPriorityDistribution returns exact counts for all 5 priority levels", () => {
    expect(buildPriorityDistribution([])).toEqual([
      { priority: "CRITICAL", count: 0 },
      { priority: "HIGH", count: 0 },
      { priority: "MEDIUM", count: 0 },
      { priority: "LOW", count: 0 },
      { priority: "MET", count: 0 },
    ]);

    const dist = buildPriorityDistribution([
      makeGapItem({ priority: "CRITICAL" }),
      makeGapItem({ priority: "CRITICAL" }),
      makeGapItem({ priority: "HIGH" }),
      makeGapItem({ priority: "LOW" }),
      makeGapItem({ priority: "MET" }),
    ]);

    expect(dist).toEqual([
      { priority: "CRITICAL", count: 2 },
      { priority: "HIGH", count: 1 },
      { priority: "MEDIUM", count: 0 },
      { priority: "LOW", count: 1 },
      { priority: "MET", count: 1 },
    ]);
  });

  it("buildHeatmapMatrix pivots flat cells into divisions × domains matrix with weighted averages", () => {
    expect(buildHeatmapMatrix([])).toEqual({
      divisions: [],
      domains: [
        "STATISTICAL",
        "TECHNICAL",
        "DIGITAL_GOVERNANCE",
        "BEHAVIOURAL_MANAGERIAL",
      ],
      rows: [],
    });

    const matrix = buildHeatmapMatrix([
      { divisionCode: "SDRD", domain: "STATISTICAL", avgLevel: 4, sampleCount: 3 },
      { divisionCode: "NAD", domain: "STATISTICAL", avgLevel: 2, sampleCount: 1 },
      { divisionCode: "NAD", domain: "TECHNICAL", avgLevel: 4, sampleCount: 3 },
    ]);

    expect(matrix.divisions).toEqual(["NAD", "SDRD"]);
    expect(matrix.domains).toEqual([
      "STATISTICAL",
      "TECHNICAL",
      "DIGITAL_GOVERNANCE",
      "BEHAVIOURAL_MANAGERIAL",
    ]);

    const nad = matrix.rows[0];
    expect(nad?.divisionCode).toBe("NAD");
    expect(nad?.totalSamples).toBe(4);
    expect(nad?.overallAvgLevel).toBe(3.5);
    expect(nad?.cells["STATISTICAL"]).toEqual({ avgLevel: 2, sampleCount: 1 });
    expect(nad?.cells["TECHNICAL"]).toEqual({ avgLevel: 4, sampleCount: 3 });
    expect(nad?.cells["DIGITAL_GOVERNANCE"]).toBeNull();
    expect(nad?.cells["BEHAVIOURAL_MANAGERIAL"]).toBeNull();

    const sdrd = matrix.rows[1];
    expect(sdrd?.divisionCode).toBe("SDRD");
    expect(sdrd?.totalSamples).toBe(3);
    expect(sdrd?.overallAvgLevel).toBe(4);
    expect(sdrd?.cells["STATISTICAL"]).toEqual({ avgLevel: 4, sampleCount: 3 });
    expect(sdrd?.cells["TECHNICAL"]).toBeNull();
  });
});

describe("analytics domain: TPAC nomination ranking & course effectiveness", () => {
  it("ranks candidates by priority + gap - fairness penalty and handles openSeats = 0", () => {
    const ranked = rankTpacNominationCandidates(
      [
        {
          userId: "u1",
          fullName: "Ananya Rao",
          employeeCode: "E1",
          divisionCode: "NAD",
          cadre: "ISS",
          targetLevel: 4,
          effectiveLevel: 2, // gap 2 -> 40 + 30 - 12 = 58
          priority: "CRITICAL",
          recentTpacCount: 1,
        },
        {
          userId: "u2",
          fullName: "Rohan Kulkarni",
          employeeCode: "E2",
          divisionCode: "SDRD",
          cadre: "SSS",
          targetLevel: 4,
          effectiveLevel: 2, // gap 2 -> 40 + 30 - 0 = 70
          priority: "CRITICAL",
          recentTpacCount: 0,
        },
        {
          userId: "u3",
          fullName: "Already Met",
          employeeCode: "E3",
          divisionCode: "NAD",
          cadre: "ISS",
          targetLevel: 3,
          effectiveLevel: 3, // gap 0 -> excluded
          priority: "LOW",
          recentTpacCount: 0,
        },
      ],
      1
    );

    expect(ranked).toHaveLength(2);
    expect(ranked[0]?.userId).toBe("u2");
    expect(ranked[0]?.score).toBe(70);
    expect(ranked[0]?.recommendedSeat).toBe(true);
    expect(ranked[1]?.userId).toBe("u1");
    expect(ranked[1]?.score).toBe(58);
    expect(ranked[1]?.recommendedSeat).toBe(false);

    const zeroSeats = rankTpacNominationCandidates(
      [
        {
          userId: "u2",
          fullName: "Rohan Kulkarni",
          employeeCode: "E2",
          divisionCode: "SDRD",
          cadre: "SSS",
          targetLevel: 4,
          effectiveLevel: 2,
          priority: "CRITICAL",
          recentTpacCount: 0,
        },
      ],
      0
    );
    expect(zeroSeats[0]?.recommendedSeat).toBe(false);
  });

  it("flags LOW_MASTERY_AFTER_COMPLETION (< 65%), EFFECTIVE, and PENDING_VERIFICATION", () => {
    const results = detectLowMasteryCourses([
      {
        catalogItemId: "c1",
        externalId: "IGOT-1",
        courseTitle: "Weak Course",
        source: "IGOT_KARMAYOGI",
        competencyCode: "STAT-101",
        completionCount: 4,
        verifiedScores: [45, 55],
      },
      {
        catalogItemId: "c2",
        externalId: "IGOT-2",
        courseTitle: "Strong Course",
        source: "IGOT_KARMAYOGI",
        competencyCode: "TECH-101",
        completionCount: 3,
        verifiedScores: [80, 90],
      },
      {
        catalogItemId: "c3",
        externalId: "IGOT-3",
        courseTitle: "Unverified Course",
        source: "NSSTA_TPAC",
        competencyCode: "DGOV-101",
        completionCount: 2,
        verifiedScores: [],
      },
    ]);

    expect(results.map((r) => [r.externalId, r.status])).toEqual([
      ["IGOT-1", "LOW_MASTERY_AFTER_COMPLETION"],
      ["IGOT-3", "PENDING_VERIFICATION"],
      ["IGOT-2", "EFFECTIVE"],
    ]);
  });
});
