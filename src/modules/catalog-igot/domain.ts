import { z } from "zod";
import type { GapItem } from "@/modules/competency/gap-domain";

export interface CatalogCandidate {
  id: string;
  externalId: string;
  source: "IGOT_KARMAYOGI" | "NSSTA_TPAC";
  titleEn: string;
  durationHours: number;
  difficultyLevel: number;
  prerequisiteCodes: string[];
  mappings: Array<{
    competencyId: string;
    competencyCode: string;
    grantsLevel: number;
  }>;
}

export interface PlannedIdpItem {
  catalogItemId: string;
  externalId: string;
  source: "IGOT_KARMAYOGI" | "NSSTA_TPAC";
  titleEn: string;
  durationHours: number;
  sequenceOrder: number;
  scheduledWeekStart: number;
  scheduledWeekEnd: number;
  targetCompetency: string;
  gapJustification: string;
}

export interface IdpPlanProposal {
  weeklyHourBudget: number;
  horizonWeeks: number;
  totalBudgetHours: number;
  totalPlannedHours: number;
  deferredCount: number;
  items: PlannedIdpItem[];
}

/**
 * Validates that prerequisite links form a DAG (no circular dependencies).
 * Returns the cycle node externalIds if a cycle is detected, or null if valid.
 */
export function detectPrerequisiteCycle(
  candidates: readonly Pick<CatalogCandidate, "externalId" | "prerequisiteCodes">[]
): string[] | null {
  const byCode = new Map(candidates.map((c) => [c.externalId, c]));
  const state = new Map<string, 0 | 1 | 2>(); // 0 unvisited, 1 visiting, 2 done

  function dfs(code: string): string[] | null {
    state.set(code, 1);
    const node = byCode.get(code);
    if (node) {
      for (const pre of node.prerequisiteCodes) {
        if (!byCode.has(pre)) continue;
        const nextState = state.get(pre) ?? 0;
        if (nextState === 1) {
          return [code, pre];
        }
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

function topologicalOrder(
  selected: readonly CatalogCandidate[],
  allByCode: ReadonlyMap<string, CatalogCandidate>
): CatalogCandidate[] {
  const selectedIds = new Set(selected.map((s) => s.externalId));
  const visited = new Set<string>();
  const ordered: CatalogCandidate[] = [];

  function visit(item: CatalogCandidate) {
    if (visited.has(item.externalId)) return;
    visited.add(item.externalId);
    for (const pre of item.prerequisiteCodes) {
      const prereqItem = allByCode.get(pre);
      if (prereqItem && selectedIds.has(prereqItem.externalId)) {
        visit(prereqItem);
      }
    }
    ordered.push(item);
  }

  for (const item of selected) {
    visit(item);
  }
  return ordered;
}

/**
 * Pure constraint-aware IDP generator:
 * 1. Matches catalog items to prioritized skill gaps (CURRENT_ROLE / MANDATE / PROGRESSION).
 * 2. Pulls in unmet prerequisite items automatically (DAG-validated).
 * 3. Topologically sorts items so prerequisites precede dependent courses.
 * 4. Schedules items within the user's weeklyHourBudget × horizonWeeks cap.
 */
export function generateConstraintAwareIdp(
  gaps: readonly GapItem[],
  catalog: readonly CatalogCandidate[],
  options: {
    weeklyHourBudget: number;
    horizonWeeks: number;
    completedCatalogIds?: ReadonlySet<string>;
  }
): IdpPlanProposal {
  const cycle = detectPrerequisiteCycle(catalog);
  if (cycle) {
    throw new Error(`Circular course prerequisite detected involving: ${cycle.join(" -> ")}`);
  }

  const weeklyHourBudget = Math.max(1, Math.min(40, options.weeklyHourBudget));
  const horizonWeeks = Math.max(1, Math.min(52, options.horizonWeeks));
  const totalBudgetHours = Number((weeklyHourBudget * horizonWeeks).toFixed(1));
  const completed = options.completedCatalogIds ?? new Set<string>();
  const allByCode = new Map(catalog.map((c) => [c.externalId, c]));

  const chosen = new Map<string, { item: CatalogCandidate; targetCode: string; reason: string }>();

  const activeGaps = gaps.filter((g) => g.gapLevels > 0 || g.isExpired);

  function addWithPrereqs(item: CatalogCandidate, targetCode: string, reason: string) {
    if (completed.has(item.id) || chosen.has(item.externalId)) return;
    for (const preCode of item.prerequisiteCodes) {
      const prereq = allByCode.get(preCode);
      if (prereq && !completed.has(prereq.id) && !chosen.has(prereq.externalId)) {
        addWithPrereqs(
          prereq,
          targetCode,
          `Prerequisite for ${item.externalId} (${item.titleEn}) addressing ${targetCode}.`
        );
      }
    }
    chosen.set(item.externalId, { item, targetCode, reason });
  }

  for (const gap of activeGaps) {
    const matching = catalog
      .filter((c) =>
        c.mappings.some((m) => m.competencyId === gap.competencyId && m.grantsLevel >= gap.targetLevel)
      )
      .sort((a, b) => a.durationHours - b.durationHours);

    const best =
      matching[0] ??
      catalog
        .filter((c) => c.mappings.some((m) => m.competencyId === gap.competencyId))
        .sort((a, b) => a.durationHours - b.durationHours)[0];

    if (!best) continue;

    const currentLabel = gap.effectiveLevel !== null ? `L${gap.effectiveLevel}` : "unverified";
    const reason = `${gap.priority} gap (${gap.kind.replace(/_/g, " ")}) on ${gap.competencyCode}: ${currentLabel} vs target L${gap.targetLevel}.`;
    addWithPrereqs(best, gap.competencyCode, reason);
  }

  const orderedCandidates = topologicalOrder(
    Array.from(chosen.values()).map((c) => c.item),
    allByCode
  );

  const items: PlannedIdpItem[] = [];
  let cumulativeHours = 0;
  let deferredCount = 0;

  for (const candidate of orderedCandidates) {
    if (cumulativeHours + candidate.durationHours > totalBudgetHours) {
      deferredCount += 1;
      continue;
    }
    const meta = chosen.get(candidate.externalId)!;
    const startWeek = Math.floor(cumulativeHours / weeklyHourBudget) + 1;
    cumulativeHours += candidate.durationHours;
    const endWeek = Math.max(startWeek, Math.ceil(cumulativeHours / weeklyHourBudget));

    items.push({
      catalogItemId: candidate.id,
      externalId: candidate.externalId,
      source: candidate.source,
      titleEn: candidate.titleEn,
      durationHours: candidate.durationHours,
      sequenceOrder: items.length + 1,
      scheduledWeekStart: startWeek,
      scheduledWeekEnd: Math.min(horizonWeeks, endWeek),
      targetCompetency: meta.targetCode,
      gapJustification: meta.reason,
    });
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

/**
 * Strict Sunbird/iGOT-contract webhook payload schema using discriminatedUnion:
 * - COURSE_COMPLETED requires completions (min 1)
 * - COURSE_UPSERT / BATCH_UPSERT require items (min 1)
 */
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

export const courseCompleteSchema = z.object({
  catalogItemId: z.string().min(1),
  idpItemId: z.string().min(1).optional(),
  targetUserId: z.string().min(1).optional(),
});
