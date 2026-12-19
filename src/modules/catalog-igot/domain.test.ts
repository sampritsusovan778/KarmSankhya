import { describe, expect, it } from "vitest";
import {
  detectPrerequisiteCycle,
  generateConstraintAwareIdp,
  sunbirdCatalogEventSchema,
  type CatalogCandidate,
} from "./domain";
import type { GapItem } from "@/modules/competency/gap-domain";

const baseGap = (overrides: Partial<GapItem>): GapItem => ({
  benchmarkId: "b-1",
  competencyId: "c-tech",
  competencyCode: "TECH-101",
  competencyNameEn: "Statistical Programming",
  competencyNameHi: "प्रोग्रामिंग",
  domain: "TECHNICAL",
  kind: "CURRENT_ROLE",
  divisionCode: null,
  isMandatory: true,
  targetLevel: 3,
  effectiveLevel: 1,
  confidence: 0.78,
  gapLevels: 2,
  priority: "CRITICAL",
  needsDiagnostic: false,
  diagnosticReason: null,
  isExpired: false,
  isLowConfidence: false,
  ...overrides,
});

const catalog: CatalogCandidate[] = [
  {
    id: "cat-base",
    externalId: "IGOT-TECH-101",
    source: "IGOT_KARMAYOGI",
    resourceType: "COURSE",
    titleEn: "Python & R Foundations",
    durationHours: 4,
    difficultyLevel: 2,
    prerequisiteCodes: [],
    mappings: [{ competencyId: "c-tech", competencyCode: "TECH-101", grantsLevel: 2 }],
  },
  {
    id: "cat-adv",
    externalId: "NSSTA-TECH-201",
    source: "NSSTA_TPAC",
    resourceType: "TPAC_BATCH",
    titleEn: "Applied Pipeline Automation",
    durationHours: 6,
    difficultyLevel: 3,
    prerequisiteCodes: ["IGOT-TECH-101"],
    batches: [
      {
        batchCode: "TPAC-2027-Q1",
        location: "NSSTA",
        startDate: "2027-01-16T09:00:00.000Z",
        endDate: "2027-01-20T17:00:00.000Z",
        seatCapacity: 30,
        seatsBooked: 15,
        status: "OPEN",
      },
    ],
    mappings: [{ competencyId: "c-tech", competencyCode: "TECH-101", grantsLevel: 3 }],
  },
  {
    id: "cat-dgov",
    externalId: "IGOT-DGOV-101",
    source: "IGOT_KARMAYOGI",
    resourceType: "COURSE",
    titleEn: "DPDP & SDC Essentials",
    durationHours: 3,
    difficultyLevel: 2,
    prerequisiteCodes: [],
    mappings: [{ competencyId: "c-dgov", competencyCode: "DGOV-101", grantsLevel: 3 }],
  },
];

describe("catalog-igot domain: logical IDP planner", () => {
  const now = new Date("2026-12-19T00:00:00.000Z");

  it("detects circular prerequisites", () => {
    expect(
      detectPrerequisiteCycle([
        { externalId: "A", prerequisiteCodes: ["B"] },
        { externalId: "B", prerequisiteCodes: ["A"] },
      ])
    ).not.toBeNull();
  });

  it("skips redundant courses at or below current effective level", () => {
    const plan = generateConstraintAwareIdp(
      [baseGap({ effectiveLevel: 3, targetLevel: 4, gapLevels: 1, priority: "HIGH" })],
      [catalog[0]!], // grantsLevel 2 <= effectiveLevel 3
      { weeklyHourBudget: 5, horizonWeeks: 4, now }
    );
    expect(plan.items).toHaveLength(0);
  });

  it("treats prerequisite chains atomically and refuses partial orphan scheduling", () => {
    const plan = generateConstraintAwareIdp(
      [
        baseGap({ priority: "CRITICAL" }), // needs 4h + 6h = 10h chain
        baseGap({
          benchmarkId: "b-2",
          competencyId: "c-dgov",
          competencyCode: "DGOV-101",
          priority: "MEDIUM",
          effectiveLevel: 1,
          targetLevel: 3,
        }), // 3h
      ],
      catalog,
      { weeklyHourBudget: 3, horizonWeeks: 2, now } // 6h budget: 10h chain won't fit -> deferred, 3h MEDIUM fits
    );
    expect(plan.items.map((i) => i.externalId)).toEqual(["IGOT-DGOV-101"]);
    expect(plan.deferredCount).toBe(1);
  });

  it("schedules iGOT prerequisite before TPAC batch start week and flags diagnostic-first", () => {
    const plan = generateConstraintAwareIdp(
      [baseGap({ needsDiagnostic: true, isExpired: true })],
      catalog,
      { weeklyHourBudget: 5, horizonWeeks: 6, now }
    );
    expect(plan.items.map((i) => i.externalId)).toEqual(["IGOT-TECH-101", "NSSTA-TECH-201"]);
    expect(plan.items[0]?.recommendedStep).toBe("VERIFY_DIAGNOSTIC_FIRST");
    expect(plan.items[1]?.batchNote).toContain("15 open seats");
  });

  it("notes full TPAC batches as waitlist / next cycle", () => {
    const fullCatalog: CatalogCandidate[] = [
      {
        ...catalog[1]!,
        prerequisiteCodes: [],
        batches: [
          {
            batchCode: "TPAC-FULL",
            location: "NSSTA",
            startDate: "2027-02-01T09:00:00.000Z",
            endDate: "2027-02-05T17:00:00.000Z",
            seatCapacity: 20,
            seatsBooked: 20,
            status: "OPEN",
          },
        ],
      },
    ];
    const plan = generateConstraintAwareIdp([baseGap({})], fullCatalog, {
      weeklyHourBudget: 6,
      horizonWeeks: 2,
      now,
    });
    expect(plan.items[0]?.batchNote).toContain("Batch full — waitlist / next cycle");
  });

  it("validates discriminated Sunbird/iGOT webhook event payloads strictly", () => {
    const valid = sunbirdCatalogEventSchema.safeParse({
      idempotencyKey: "evt-2026-12-19-001",
      eventType: "COURSE_UPSERT",
      items: [
        {
          externalId: "IGOT-NEW-101",
          titleEn: "New Course",
          provider: "iGOT",
          durationHours: 2,
          competencyMappings: [
            { competencyCode: "stat-101", grantsLevel: 2, taxonomyTag: "SUNBIRD:STAT" },
          ],
        },
      ],
    });
    expect(valid.success).toBe(true);
    expect(
      sunbirdCatalogEventSchema.safeParse({
        idempotencyKey: "evt-empty-001",
        eventType: "COURSE_COMPLETED",
        completions: [],
      }).success
    ).toBe(false);
  });
});
