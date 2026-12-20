import { z } from "zod";
import type { GapItem } from "@/modules/competency/gap-domain";

export interface CatalogBatchSummary {
  batchCode: string;
  location: string;
  startDate: string;
  endDate: string;
  seatCapacity: number;
  seatsBooked: number;
  status: string;
}

export interface CatalogCandidate {
  id: string;
  externalId: string;
  source: "IGOT_KARMAYOGI" | "NSSTA_TPAC" | "OPEN_SOURCE" | "YOUTUBE_LECTURE";
  resourceType?: "COURSE" | "TPAC_BATCH" | "LECTURE_VIDEO" | "STUDY_MATERIAL";
  titleEn: string;
  durationHours: number;
  difficultyLevel: number;
  prerequisiteCodes: string[];
  batches?: CatalogBatchSummary[];
  mappings: Array<{
    competencyId: string;
    competencyCode: string;
    grantsLevel: number;
  }>;
}

export type RecommendedNextStep = "VERIFY_DIAGNOSTIC_FIRST" | "START_TRAINING";

export interface PlannedIdpItem {
  catalogItemId: string;
  externalId: string;
  source: "IGOT_KARMAYOGI" | "NSSTA_TPAC" | "OPEN_SOURCE" | "YOUTUBE_LECTURE";
  titleEn: string;
  durationHours: number;
  sequenceOrder: number;
  scheduledWeekStart: number;
  scheduledWeekEnd: number;
  targetCompetency: string;
  gapJustification: string;
  priority: GapItem["priority"];
  recommendedStep: RecommendedNextStep;
  batchNote: string | null;
}

export interface IdpPlanProposal {
  weeklyHourBudget: number;
  horizonWeeks: number;
  totalBudgetHours: number;
  totalPlannedHours: number;
  deferredCount: number;
  items: PlannedIdpItem[];
}

const PRIORITY_RANK: Record<GapItem["priority"], number> = {
  CRITICAL: 0,
  HIGH: 1,
  MEDIUM: 2,
  LOW: 3,
  MET: 4,
};

const LENS_RANK: Record<GapItem["kind"], number> = {
  CURRENT_ROLE: 0,
  DIVISIONAL_MANDATE: 1,
  CAREER_PROGRESSION: 2,
};

/**
 * Validates that prerequisite links form a DAG (no circular dependencies).
 * Returns the cycle node externalIds if a cycle is detected, or null if valid.
 */
export function detectPrerequisiteCycle(
  candidates: readonly Pick<CatalogCandidate, "externalId" | "prerequisiteCodes">[]
): string[] | null {
  const byCode = new Map(candidates.map((c) => [c.externalId, c]));
  const state = new Map<string, 0 | 1 | 2>();

  function dfs(code: string): string[] | null {
    state.set(code, 1);
    const node = byCode.get(code);
    if (node) {
      for (const pre of node.prerequisiteCodes) {
        if (!byCode.has(pre)) continue;
        const nextState = state.get(pre) ?? 0;
        if (nextState === 1) return [code, pre];
        if (nextState === 0) {
          const cycle = dfs(pre);
          if (cycle) return cycle;
        }
      }
    }
    state.set(code, 2);
    return null;
  }

  for (const item of candidates) {
    if ((state.get(item.externalId) ?? 0) === 0) {
      const cycle = dfs(item.externalId);
      if (cycle) return cycle;
    }
  }
  return null;
}

function collectAtomicChain(
  target: CatalogCandidate,
  allByCode: ReadonlyMap<string, CatalogCandidate>,
  completedIds: ReadonlySet<string>,
  alreadyPlannedIds: ReadonlySet<string>,
  chainTargetCode: string,
  targetReason: string
): Array<{ item: CatalogCandidate; targetCode: string; reason: string }> {
  const visited = new Set<string>();
  const chain: Array<{ item: CatalogCandidate; targetCode: string; reason: string }> = [];

  function visit(node: CatalogCandidate, reason: string) {
    if (
      completedIds.has(node.id) ||
      alreadyPlannedIds.has(node.externalId) ||
      visited.has(node.externalId)
    ) {
      return;
    }
    visited.add(node.externalId);
    for (const preCode of node.prerequisiteCodes) {
      const prereq = allByCode.get(preCode);
      if (prereq) {
        visit(
          prereq,
          `Prerequisite for ${node.externalId} (${node.titleEn}) addressing ${chainTargetCode}.`
        );
      }
    }
    chain.push({ item: node, targetCode: chainTargetCode, reason });
  }

  visit(target, targetReason);
  return chain;
}

function describeUpcomingBatch(
  item: CatalogCandidate,
  now: Date
): { note: string | null; startWeek: number | null; isFull: boolean } {
  if (item.source !== "NSSTA_TPAC" || !item.batches || item.batches.length === 0) {
    return { note: null, startWeek: null, isFull: false };
  }

  const sorted = [...item.batches].sort(
    (a, b) => new Date(a.startDate).getTime() - new Date(b.startDate).getTime()
  );
  const openBatch = sorted.find((b) => b.status === "OPEN" && b.seatsBooked < b.seatCapacity);
  if (openBatch) {
    const startMs = new Date(openBatch.startDate).getTime();
    const diffWeeks = Math.max(1, Math.ceil((startMs - now.getTime()) / (7 * 24 * 60 * 60 * 1000)));
    const openSeats = openBatch.seatCapacity - openBatch.seatsBooked;
    return {
      note: `Batch ${openBatch.batchCode} (${openBatch.startDate.slice(0, 10)}, ${openSeats} open seats).`,
      startWeek: diffWeeks,
      isFull: false,
    };
  }

  const firstFull = sorted[0]!;
  return {
    note: `Batch full — waitlist / next cycle (${firstFull.batchCode}).`,
    startWeek: null,
    isFull: true,
  };
}

/**
 * Logical, constraint-aware IDP generator:
 * 1. Filters to actionable courses (`COURSE`/`TPAC_BATCH`) strictly advancing proficiency
 *    (`mapping.grantsLevel > (gap.effectiveLevel ?? 0)`).
 * 2. Processes gaps strictly by Priority (CRITICAL -> HIGH -> MEDIUM -> LOW) and Lens.
 * 3. Adds prerequisite chains atomically only if the entire chain fits remaining budget.
 * 4. Marks diagnostic-first guidance when evidence is unverified or expired.
 * 5. Accounts for NSSTA TPAC batch seat availability and start weeks.
 */
export function generateConstraintAwareIdp(
  gaps: readonly GapItem[],
  catalog: readonly CatalogCandidate[],
  options: {
    weeklyHourBudget: number;
    horizonWeeks: number;
    completedCatalogIds?: ReadonlySet<string>;
    now?: Date;
  }
): IdpPlanProposal {
  const cycle = detectPrerequisiteCycle(catalog);
  if (cycle) {
    throw new Error(`Circular course prerequisite detected involving: ${cycle.join(" -> ")}`);
  }

  const now = options.now ?? new Date();
  const weeklyHourBudget = Math.max(1, Math.min(40, options.weeklyHourBudget));
  const horizonWeeks = Math.max(1, Math.min(52, options.horizonWeeks));
  const totalBudgetHours = Number((weeklyHourBudget * horizonWeeks).toFixed(1));
  const completedIds = options.completedCatalogIds ?? new Set<string>();

  const schedulableCatalog = catalog.filter(
    (c) =>
      c.resourceType === undefined ||
      c.resourceType === "COURSE" ||
      c.resourceType === "TPAC_BATCH"
  );
  const allByCode = new Map(schedulableCatalog.map((c) => [c.externalId, c]));

  const activeGaps = [...gaps]
    .filter((g) => g.gapLevels > 0 || g.isExpired)
    .sort((a, b) => {
      const pDiff = PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
      if (pDiff !== 0) return pDiff;
      const lDiff = LENS_RANK[a.kind] - LENS_RANK[b.kind];
      if (lDiff !== 0) return lDiff;
      return b.gapLevels - a.gapLevels;
    });

  const plannedExternalIds = new Set<string>();
  const items: PlannedIdpItem[] = [];
  let cumulativeHours = 0;
  let deferredCount = 0;

  for (const gap of activeGaps) {
    const currentLevel = gap.effectiveLevel ?? 0;

    // Never recommend redundant courses at or below the officer's verified proficiency.
    const advancingCourses = schedulableCatalog.filter(
      (c) =>
        !completedIds.has(c.id) &&
        !plannedExternalIds.has(c.externalId) &&
        c.mappings.some((m) => m.competencyId === gap.competencyId && m.grantsLevel > currentLevel)
    );

    if (advancingCourses.length === 0) continue;

    // Prefer shortest course meeting targetLevel, otherwise highest advancing level.
    const meetsTarget = advancingCourses
      .filter((c) =>
        c.mappings.some(
          (m) => m.competencyId === gap.competencyId && m.grantsLevel >= gap.targetLevel
        )
      )
      .sort((a, b) => a.durationHours - b.durationHours);

    const best =
      meetsTarget[0] ??
      [...advancingCourses].sort((a, b) => {
        const aMax = Math.max(
          ...a.mappings
            .filter((m) => m.competencyId === gap.competencyId)
            .map((m) => m.grantsLevel)
        );
        const bMax = Math.max(
          ...b.mappings
            .filter((m) => m.competencyId === gap.competencyId)
            .map((m) => m.grantsLevel)
        );
        return bMax - aMax || a.durationHours - b.durationHours;
      })[0];

    if (!best) continue;

    const batchInfo = describeUpcomingBatch(best, now);
    const currentLabel = gap.effectiveLevel !== null ? `L${gap.effectiveLevel}` : "unverified";
    const baseReason = `${gap.priority} gap (${gap.kind.replace(/_/g, " ")}) on ${gap.competencyCode}: ${currentLabel} vs target L${gap.targetLevel}.${
      batchInfo.note ? ` ${batchInfo.note}` : ""
    }`;

    const chain = collectAtomicChain(
      best,
      allByCode,
      completedIds,
      plannedExternalIds,
      gap.competencyCode,
      baseReason
    );
    if (chain.length === 0) continue;

    const chainHours = chain.reduce((sum, node) => sum + node.item.durationHours, 0);
    if (cumulativeHours + chainHours > totalBudgetHours) {
      deferredCount += 1;
      continue;
    }

    const recommendedStep: RecommendedNextStep = gap.needsDiagnostic
      ? "VERIFY_DIAGNOSTIC_FIRST"
      : "START_TRAINING";

    // Blended scheduling: if the final item is a TPAC batch within horizon, place prereqs before it.
    const tpacWeekCap =
      batchInfo.startWeek !== null && batchInfo.startWeek <= horizonWeeks
        ? Math.max(1, batchInfo.startWeek - 1)
        : null;

    for (const node of chain) {
      const nodeBatch = describeUpcomingBatch(node.item, now);
      let startWeek = Math.floor(cumulativeHours / weeklyHourBudget) + 1;
      cumulativeHours += node.item.durationHours;
      let endWeek = Math.max(startWeek, Math.ceil(cumulativeHours / weeklyHourBudget));

      if (node.item.externalId !== best.externalId && tpacWeekCap !== null) {
        startWeek = Math.min(startWeek, tpacWeekCap);
        endWeek = Math.min(endWeek, tpacWeekCap);
      }

      plannedExternalIds.add(node.item.externalId);
      items.push({
        catalogItemId: node.item.id,
        externalId: node.item.externalId,
        source: node.item.source,
        titleEn: node.item.titleEn,
        durationHours: node.item.durationHours,
        sequenceOrder: items.length + 1,
        scheduledWeekStart: Math.min(horizonWeeks, startWeek),
        scheduledWeekEnd: Math.min(horizonWeeks, endWeek),
        targetCompetency: node.targetCode,
        gapJustification: node.reason,
        priority: gap.priority,
        recommendedStep,
        batchNote: nodeBatch.note,
      });
    }
  }

  return {
    weeklyHourBudget,
    horizonWeeks,
    totalBudgetHours,
    totalPlannedHours: Number(cumulativeHours.toFixed(1)),
    deferredCount,
    items,
  };
}

const catalogWebhookItemSchema = z.object({
  externalId: z.string().trim().min(2).max(64),
  titleEn: z.string().trim().min(3).max(200),
  titleHi: z.string().trim().max(200).optional(),
  provider: z.string().trim().min(2).max(120),
  description: z.string().trim().max(1000).default(""),
  durationHours: z.number().positive().max(200),
  difficultyLevel: z.number().int().min(1).max(5).default(2),
  prerequisiteCodes: z.array(z.string()).default([]),
  deliveryFormat: z.string().trim().min(2).max(64).default("SELF_PACED"),
  competencyMappings: z
    .array(
      z.object({
        competencyCode: z.string().trim().min(2).max(64).toUpperCase(),
        grantsLevel: z.number().int().min(1).max(5),
        taxonomyTag: z.string().trim().min(2).max(100),
      })
    )
    .default([]),
});

const completionWebhookItemSchema = z.object({
  employeeCode: z.string().trim().min(3).max(64),
  externalId: z.string().trim().min(2).max(64),
  completedAt: z.string().datetime().optional(),
});

export const sunbirdCatalogEventSchema = z.discriminatedUnion("eventType", [
  z.object({
    idempotencyKey: z.string().trim().min(4).max(128),
    eventType: z.literal("COURSE_COMPLETED"),
    source: z.enum(["IGOT_KARMAYOGI", "NSSTA_TPAC"]).default("IGOT_KARMAYOGI"),
    completions: z.array(completionWebhookItemSchema).min(1),
  }),
  z.object({
    idempotencyKey: z.string().trim().min(4).max(128),
    eventType: z.literal("COURSE_UPSERT"),
    source: z.enum(["IGOT_KARMAYOGI", "NSSTA_TPAC"]).default("IGOT_KARMAYOGI"),
    items: z.array(catalogWebhookItemSchema).min(1),
  }),
  z.object({
    idempotencyKey: z.string().trim().min(4).max(128),
    eventType: z.literal("BATCH_UPSERT"),
    source: z.enum(["IGOT_KARMAYOGI", "NSSTA_TPAC"]).default("IGOT_KARMAYOGI"),
    items: z.array(catalogWebhookItemSchema).min(1),
  }),
]);

export type SunbirdCatalogEvent = z.infer<typeof sunbirdCatalogEventSchema>;

export const idpGenerateRequestSchema = z.object({
  weeklyHourBudget: z.number().min(1).max(40).default(4),
  horizonWeeks: z.number().int().min(1).max(52).default(8),
});

export const idpEnrollSchema = z.object({
  catalogItemId: z.string().min(1),
  idpItemId: z.string().min(1).optional(),
});

export const courseCompleteSchema = z.object({
  catalogItemId: z.string().min(1),
  idpItemId: z.string().min(1).optional(),
  targetUserId: z.string().min(1).optional(),
});

export const catalogItemUpsertSchema = z
  .object({
    externalId: z.string().trim().min(3).max(80),
    source: z.enum(["IGOT_KARMAYOGI", "NSSTA_TPAC", "OPEN_SOURCE", "YOUTUBE_LECTURE"]),
    resourceType: z.enum(["COURSE", "TPAC_BATCH", "LECTURE_VIDEO", "STUDY_MATERIAL"]),
    titleEn: z.string().trim().min(3).max(200),
    titleHi: z.string().trim().min(1).max(200).optional(),
    provider: z.string().trim().min(2).max(160),
    description: z.string().trim().min(5).max(1000),
    durationHours: z.number().min(0.25).max(200),
    difficultyLevel: z.number().int().min(1).max(5),
    deliveryFormat: z.string().trim().min(2).max(60).default("SELF_PACED"),
    resourceUrl: z.string().trim().url().optional().nullable(),
    youtubeVideoId: z
      .string()
      .trim()
      .regex(/^[A-Za-z0-9_-]{6,20}$/, "Invalid YouTube video ID format")
      .optional()
      .nullable(),
    competencyId: z.string().min(1),
    grantsLevel: z.number().int().min(1).max(5),
  })
  .refine(
    (data) =>
      data.resourceType !== "LECTURE_VIDEO" ||
      Boolean(data.youtubeVideoId || data.resourceUrl),
    {
      message: "LECTURE_VIDEO requires either youtubeVideoId or resourceUrl.",
      path: ["youtubeVideoId"],
    }
  );

export const trainingBatchUpsertSchema = z
  .object({
    catalogItemId: z.string().min(1),
    batchCode: z.string().trim().min(3).max(64),
    location: z.string().trim().min(2).max(160),
    startDate: z.string().min(1),
    endDate: z.string().min(1),
    seatCapacity: z.number().int().min(1).max(1000),
    seatsBooked: z.number().int().min(0).max(1000).default(0),
    status: z.enum(["OPEN", "WAITLIST", "CLOSED", "COMPLETED"]).default("OPEN"),
  })
  .refine(
    (d) => new Date(d.startDate).getTime() < new Date(d.endDate).getTime(),
    {
      message: "startDate must be strictly before endDate.",
      path: ["endDate"],
    }
  )
  .refine((d) => d.seatsBooked <= d.seatCapacity, {
    message: "seatsBooked cannot exceed seatCapacity.",
    path: ["seatsBooked"],
  });

export type CatalogItemUpsertInput = z.infer<typeof catalogItemUpsertSchema>;
export type TrainingBatchUpsertInput = z.infer<typeof trainingBatchUpsertSchema>;
