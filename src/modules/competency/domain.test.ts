import { describe, expect, it } from "vitest";
import {
  computeEffectiveCompetency,
  computeExpiryDate,
  parseAndValidateHrmsCsv,
  validateHrmsJsonRecords,
} from "./domain";

const now = new Date("2026-12-19T00:00:00.000Z");
const future = new Date("2027-12-19T00:00:00.000Z");
const past = new Date("2026-01-01T00:00:00.000Z");

describe("competency domain: computeEffectiveCompetency", () => {
  it("returns null level and low confidence when no evidence exists", () => {
    const result = computeEffectiveCompetency([], now);
    expect(result.effectiveLevel).toBeNull();
    expect(result.confidence).toBe(0);
    expect(result.isLowConfidence).toBe(true);
    expect(result.isExpired).toBe(false);
  });

  it("excludes expired evidence and marks isExpired when none remain active", () => {
    const result = computeEffectiveCompetency(
      [
        {
          source: "HRMS_BASELINE",
          level: 3,
          weight: 0.4,
          confidence: 0.45,
          observedAt: new Date("2024-01-01T00:00:00.000Z"),
          expiresAt: past,
        },
      ],
      now
    );
    expect(result.effectiveLevel).toBeNull();
    expect(result.activeEvidenceCount).toBe(0);
    expect(result.expiredEvidenceCount).toBe(1);
    expect(result.isExpired).toBe(true);
  });

  it("weights stronger sources higher and applies corroboration confidence bonus", () => {
    const result = computeEffectiveCompetency(
      [
        {
          source: "HRMS_BASELINE",
          level: 2,
          weight: 0.4,
          confidence: 0.45,
          observedAt: new Date("2026-06-01T00:00:00.000Z"),
          expiresAt: future,
        },
        {
          source: "COURSE_COMPLETION",
          level: 4,
          weight: 0.85,
          confidence: 0.82,
          observedAt: new Date("2026-10-01T00:00:00.000Z"),
          expiresAt: future,
        },
      ],
      now
    );
    expect(result.effectiveLevel).toBe(4);
    expect(result.confidence).toBeCloseTo(0.87, 2);
    expect(result.isLowConfidence).toBe(false);
    expect(result.activeEvidenceCount).toBe(2);
  });

  it("honors the latest active MANUAL_OVERRIDE over weighted average", () => {
    const result = computeEffectiveCompetency(
      [
        {
          source: "COURSE_COMPLETION",
          level: 2,
          weight: 0.85,
          confidence: 0.82,
          observedAt: new Date("2026-09-01T00:00:00.000Z"),
          expiresAt: future,
        },
        {
          source: "MANUAL_OVERRIDE",
          level: 5,
          weight: 1.0,
          confidence: 0.95,
          observedAt: new Date("2026-11-01T00:00:00.000Z"),
          expiresAt: future,
        },
      ],
      now
    );
    expect(result.effectiveLevel).toBe(5);
    expect(result.hasManualOverride).toBe(true);
  });

  it("computes expiry dates across UTC month boundaries", () => {
    const exp = computeExpiryDate(new Date("2026-01-15T00:00:00.000Z"), 12);
    expect(exp.toISOString()).toBe("2027-01-15T00:00:00.000Z");
  });
});

describe("competency domain: HRMS CSV & JSON validation", () => {
  it("parses valid CSV rows and flags malformed rows with clear errors", () => {
    const csv = [
      "employeeCode,email,fullName,designation,cadre,divisionCode,competencyCode,baselineLevel",
      'MOSPI-101,asha.verma@mospi.gov.in,"Asha Verma",Deputy Director,ISS,NAD,STAT-101,3',
      "MOSPI-102,bad-email,Incomplete User,Officer,SSS,SDRD,STAT-101,9",
    ].join("\n");

    const rows = parseAndValidateHrmsCsv(csv);
    expect(rows).toHaveLength(2);
    expect(rows[0]?.errors).toEqual([]);
    expect(rows[0]?.data?.fullName).toBe("Asha Verma");
    expect(rows[0]?.data?.baselineLevel).toBe(3);
    expect(rows[1]?.errors.length).toBeGreaterThan(0);
  });

  it("validates JSON record arrays cleanly", () => {
    const rows = validateHrmsJsonRecords([
      {
        employeeCode: "MOSPI-201",
        email: "dev.patel@mospi.gov.in",
        fullName: "Dev Patel",
        designation: "Statistical Officer",
        cadre: "sss",
        divisionCode: "sdrd",
      },
      { employeeCode: "X" },
    ]);
    expect(rows[0]?.data?.cadre).toBe("SSS");
    expect(rows[0]?.data?.divisionCode).toBe("SDRD");
    expect(rows[1]?.errors.length).toBeGreaterThan(0);
  });
});
