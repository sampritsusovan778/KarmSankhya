import { describe, expect, it } from "vitest";
import {
  detectPrerequisiteCycle,
  generateConstraintAwareIdp,
  sunbirdCatalogEventSchema,
  type CatalogCandidate,
} from "./domain";
import type { GapItem } from "@/modules/competency/gap-domain";

const catalog: CatalogCandidate[] = [
  {
    id: "cat-base",
    externalId: "IGOT-TECH-101",
    source: "IGOT_KARMAYOGI",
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
    titleEn: "Applied Pipeline Automation",
    durationHours: 6,
    difficultyLevel: 3,
    prerequisiteCodes: ["IGOT-TECH-101"],
    mappings: [{ competencyId: "c-tech", competencyCode: "TECH-101", grantsLevel: 3 }],
  },
  {
    id: "cat-dgov",
    externalId: "IGOT-DGOV-101",
    source: "IGOT_KARMAYOGI",
    titleEn: "DPDP & SDC Essentials",
    durationHours: 3,
    difficultyLevel: 2,
    prerequisiteCodes: [],
    mappings: [{ competencyId: "c-dgov", competencyCode: "DGOV-101", grantsLevel: 3 }],
  },
];

const gaps: GapItem[] = [
  {
    benchmarkId: "b1",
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
  },
  {
    benchmarkId: "b2",
    competencyId: "c-dgov",
    competencyCode: "DGOV-101",
    competencyNameEn: "Data Privacy",
    competencyNameHi: "गोपनीयता",
    domain: "DIGITAL_GOVERNANCE",
    kind: "CURRENT_ROLE",
    divisionCode: null,
    isMandatory: true,
    targetLevel: 3,
    effectiveLevel: null,
    confidence: 0,
    gapLevels: 3,
    priority: "CRITICAL",
    needsDiagnostic: true,
    diagnosticReason: "Expired",
    isExpired: true,
    isLowConfidence: true,
  },
];

describe("catalog-igot domain: DAG validation & IDP planner", () => {
  it("detects circular prerequisites", () => {
    const cycle = detectPrerequisiteCycle([
      { externalId: "A", prerequisiteCodes: ["B"] },
      { externalId: "B", prerequisiteCodes: ["A"] },
    ]);
    expect(cycle).not.toBeNull();
  });

  it("orders prerequisites before dependent courses and respects hour budget", () => {
    const plan = generateConstraintAwareIdp(gaps, catalog, {
      weeklyHourBudget: 5,
      horizonWeeks: 2, // 10h max -> fits 4+6=10h, defers 3h DGOV
    });
    expect(plan.items.map((i) => i.externalId)).toEqual(["IGOT-TECH-101", "NSSTA-TECH-201"]);
    expect(plan.totalPlannedHours).toBe(10);
    expect(plan.deferredCount).toBe(1);
    expect(plan.items[0]?.gapJustification).toContain("Prerequisite");
  });

  it("validates Sunbird/iGOT webhook event payloads strictly", () => {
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
    if (valid.success && valid.data.eventType !== "COURSE_COMPLETED") {
      expect(valid.data.items[0]?.competencyMappings[0]?.competencyCode).toBe("STAT-101");
    }

    const emptyCompleted = sunbirdCatalogEventSchema.safeParse({
      idempotencyKey: "evt-empty-001",
      eventType: "COURSE_COMPLETED",
      completions: [],
    });
    expect(emptyCompleted.success).toBe(false);

    const missingItems = sunbirdCatalogEventSchema.safeParse({
      idempotencyKey: "evt-missing-001",
      eventType: "COURSE_UPSERT",
    });
    expect(missingItems.success).toBe(false);
  });
});
