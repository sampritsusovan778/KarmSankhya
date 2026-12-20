import {
  COMPETENCY_DOMAINS,
  type CompetencyDomain,
} from "@/modules/competency/domain";
import type { GapItem, GapPriority } from "@/modules/competency/gap-domain";

export interface HeatmapCellInput {
  divisionCode: string;
  domain: string;
  effectiveLevel: number | null;
}

export interface HeatmapCell {
  divisionCode: string;
  domain: string;
  sampleCount: number;
  avgLevel: number;
}

/**
 * Pure aggregator building division × competency-domain average proficiency cells.
 */
export function buildCompetencyHeatmap(
  inputs: readonly HeatmapCellInput[]
): HeatmapCell[] {
  const buckets = new Map<string, { divisionCode: string; domain: string; sum: number; count: number }>();

  for (const row of inputs) {
    if (row.effectiveLevel === null) continue;
    const key = `${row.divisionCode}::${row.domain}`;
    const existing = buckets.get(key);
    if (existing) {
      existing.sum += row.effectiveLevel;
      existing.count += 1;
    } else {
      buckets.set(key, {
        divisionCode: row.divisionCode,
        domain: row.domain,
        sum: row.effectiveLevel,
        count: 1,
      });
    }
  }

  return Array.from(buckets.values())
    .map((b) => ({
      divisionCode: b.divisionCode,
      domain: b.domain,
      sampleCount: b.count,
      avgLevel: Number((b.sum / b.count).toFixed(2)),
    }))
    .sort((a, b) => a.divisionCode.localeCompare(b.divisionCode) || a.domain.localeCompare(b.domain));
}

export interface PrePostPair {
  baselineLevel: number;
  postCourseLevel: number;
}

export interface TrainingLiftSummary {
  pairedObservations: number;
  avgBaselineLevel: number;
  avgPostLevel: number;
  avgLiftLevels: number;
}

/**
 * Pure pre/post training lift calculator comparing pre-training evidence
 * (HRMS_BASELINE / DIAGNOSTIC) against subsequent COURSE_COMPLETION levels.
 */
export function computeTrainingLift(pairs: readonly PrePostPair[]): TrainingLiftSummary {
  if (pairs.length === 0) {
    return {
      pairedObservations: 0,
      avgBaselineLevel: 0,
      avgPostLevel: 0,
      avgLiftLevels: 0,
    };
  }

  let sumBase = 0;
  let sumPost = 0;
  for (const p of pairs) {
    sumBase += p.baselineLevel;
    sumPost += p.postCourseLevel;
  }

  const avgBaselineLevel = Number((sumBase / pairs.length).toFixed(2));
  const avgPostLevel = Number((sumPost / pairs.length).toFixed(2));
  const avgLiftLevels = Number(((sumPost - sumBase) / pairs.length).toFixed(2));

  return {
    pairedObservations: pairs.length,
    avgBaselineLevel,
    avgPostLevel,
    avgLiftLevels,
  };
}

export interface TpacDemandRow {
  batchCode: string;
  courseTitle: string;
  competencyCode: string;
  seatCapacity: number;
  seatsBooked: number;
  openSeats: number;
  estimatedDemand: number;
  shortfall: number;
}

export function forecastTpacSeatDemand(
  batches: readonly {
    batchCode: string;
    courseTitle: string;
    competencyCode: string;
    seatCapacity: number;
    seatsBooked: number;
  }[],
  gapCountByCompetency: ReadonlyMap<string, number>
): TpacDemandRow[] {
  return batches.map((b) => {
    const openSeats = Math.max(0, b.seatCapacity - b.seatsBooked);
    const estimatedDemand = gapCountByCompetency.get(b.competencyCode) ?? 0;
    return {
      ...b,
      openSeats,
      estimatedDemand,
      shortfall: Math.max(0, estimatedDemand - openSeats),
    };
  });
}

export interface DomainGapProfileRow {
  domain: CompetencyDomain;
  avgTargetLevel: number;
  avgEffectiveLevel: number;
  avgConfidencePct: number;
  metCount: number;
  gapCount: number;
  benchmarkCount: number;
}

/**
 * Pure aggregator returning one row per canonical FRAC domain comparing
 * average effective proficiency level against average benchmark target level.
 * Unverified competencies (effectiveLevel === null) contribute 0 to the
 * effective average to stay aligned with gap-domain's gap calculation.
 */
export function buildDomainGapProfile(
  gapItems: readonly GapItem[]
): DomainGapProfileRow[] {
  const buckets = new Map<
    CompetencyDomain,
    {
      sumTarget: number;
      sumEffective: number;
      sumConfidence: number;
      metCount: number;
      gapCount: number;
      benchmarkCount: number;
    }
  >();

  for (const domain of COMPETENCY_DOMAINS) {
    buckets.set(domain, {
      sumTarget: 0,
      sumEffective: 0,
      sumConfidence: 0,
      metCount: 0,
      gapCount: 0,
      benchmarkCount: 0,
    });
  }

  for (const item of gapItems) {
    const bucket = buckets.get(item.domain);
    if (!bucket) continue;
    bucket.sumTarget += item.targetLevel;
    bucket.sumEffective += item.effectiveLevel ?? 0;
    bucket.sumConfidence += item.confidence;
    if (item.priority === "MET") bucket.metCount += 1;
    if (item.gapLevels > 0) bucket.gapCount += 1;
    bucket.benchmarkCount += 1;
  }

  return COMPETENCY_DOMAINS.map((domain) => {
    const bucket = buckets.get(domain);
    if (!bucket || bucket.benchmarkCount === 0) {
      return {
        domain,
        avgTargetLevel: 0,
        avgEffectiveLevel: 0,
        avgConfidencePct: 0,
        metCount: 0,
        gapCount: 0,
        benchmarkCount: 0,
      };
    }

    const n = bucket.benchmarkCount;
    return {
      domain,
      avgTargetLevel: Number((bucket.sumTarget / n).toFixed(2)),
      avgEffectiveLevel: Number((bucket.sumEffective / n).toFixed(2)),
      avgConfidencePct: Math.round((bucket.sumConfidence / n) * 100),
      metCount: bucket.metCount,
      gapCount: bucket.gapCount,
      benchmarkCount: n,
    };
  });
}

export const PRIORITY_ORDER: readonly GapPriority[] = [
  "CRITICAL",
  "HIGH",
  "MEDIUM",
  "LOW",
  "MET",
] as const;

export interface PriorityDistributionRow {
  priority: GapPriority;
  count: number;
}

/**
 * Pure aggregator returning exact counts for CRITICAL, HIGH, MEDIUM, LOW, and MET
 * in canonical severity order.
 */
export function buildPriorityDistribution(
  gapItems: readonly GapItem[]
): PriorityDistributionRow[] {
  const counts: Record<GapPriority, number> = {
    CRITICAL: 0,
    HIGH: 0,
    MEDIUM: 0,
    LOW: 0,
    MET: 0,
  };

  for (const item of gapItems) {
    counts[item.priority] += 1;
  }

  return PRIORITY_ORDER.map((priority) => ({
    priority,
    count: counts[priority],
  }));
}

export interface HeatmapMatrixCell {
  avgLevel: number;
  sampleCount: number;
}

export interface HeatmapMatrixRow {
  divisionCode: string;
  totalSamples: number;
  overallAvgLevel: number | null;
  cells: Record<string, HeatmapMatrixCell | null>;
}

export interface HeatmapMatrix {
  divisions: string[];
  domains: string[];
  rows: HeatmapMatrixRow[];
}

/**
 * Pure pivot transforming flat (divisionCode, domain, avgLevel, sampleCount) rows
 * into a structured divisions[] × domains[] lookup matrix for statistical heatmaps.
 * Always includes the 4 canonical FRAC domains as columns; preserves any extra
 * domains sorted alphabetically after them.
 */
export function buildHeatmapMatrix(
  cells: readonly HeatmapCell[]
): HeatmapMatrix {
  const divisionSet = new Set<string>();
  const extraDomains = new Set<string>();
  const canonicalSet = new Set<string>(COMPETENCY_DOMAINS);
  const lookup = new Map<string, HeatmapMatrixCell>();

  for (const cell of cells) {
    divisionSet.add(cell.divisionCode);
    if (!canonicalSet.has(cell.domain)) {
      extraDomains.add(cell.domain);
    }
    lookup.set(`${cell.divisionCode}::${cell.domain}`, {
      avgLevel: cell.avgLevel,
      sampleCount: cell.sampleCount,
    });
  }

  const divisions = Array.from(divisionSet).sort((a, b) => a.localeCompare(b));
  const domains = [
    ...COMPETENCY_DOMAINS,
    ...Array.from(extraDomains).sort((a, b) => a.localeCompare(b)),
  ];

  const rows: HeatmapMatrixRow[] = divisions.map((divisionCode) => {
    const rowCells: Record<string, HeatmapMatrixCell | null> = {};
    let totalSamples = 0;
    let weightedSum = 0;

    for (const domain of domains) {
      const match = lookup.get(`${divisionCode}::${domain}`) ?? null;
      rowCells[domain] = match;
      if (match && match.sampleCount > 0) {
        totalSamples += match.sampleCount;
        weightedSum += match.avgLevel * match.sampleCount;
      }
    }

    return {
      divisionCode,
      totalSamples,
      overallAvgLevel:
        totalSamples > 0 ? Number((weightedSum / totalSamples).toFixed(2)) : null,
      cells: rowCells,
    };
  });

  return {
    divisions,
    domains,
    rows,
  };
}

export type NominationPriority = "CRITICAL" | "HIGH" | "MEDIUM" | "LOW";

const NOMINATION_PRIORITY_WEIGHT: Record<NominationPriority, number> = {
  CRITICAL: 40,
  HIGH: 30,
  MEDIUM: 20,
  LOW: 10,
};

export interface TpacNominationCandidateInput {
  userId: string;
  fullName: string;
  employeeCode: string;
  divisionCode: string;
  cadre: string;
  targetLevel: number;
  effectiveLevel: number | null;
  priority: NominationPriority;
  recentTpacCount: number;
}

export interface RankedTpacNominee {
  rank: number;
  userId: string;
  fullName: string;
  employeeCode: string;
  divisionCode: string;
  cadre: string;
  gapLevels: number;
  priority: NominationPriority;
  recentTpacCount: number;
  score: number;
  reason: string;
  recommendedSeat: boolean;
}

/**
 * Deterministic TPAC nomination ranking formula:
 * score = priorityWeight + (gapLevels * 15) - (recentTpacCount * 12)
 * Tie-break: higher gapLevels, fewer recentTpacCount, alphabetical fullName.
 */
export function rankTpacNominationCandidates(
  candidates: readonly TpacNominationCandidateInput[],
  openSeats: number
): RankedTpacNominee[] {
  const safeOpenSeats = Math.max(0, Math.floor(openSeats));

  const scored = candidates
    .map((c) => {
      const gapLevels = Math.max(0, c.targetLevel - (c.effectiveLevel ?? 0));
      if (gapLevels === 0) return null;
      const priorityPts = NOMINATION_PRIORITY_WEIGHT[c.priority];
      const gapPts = gapLevels * 15;
      const fairnessPenalty = Math.max(0, c.recentTpacCount) * 12;
      const score = priorityPts + gapPts - fairnessPenalty;

      const reasonParts = [
        `${c.priority} gap (${gapLevels}L)`,
        c.effectiveLevel === null ? "unverified baseline" : `L${c.effectiveLevel}→L${c.targetLevel}`,
      ];
      if (c.recentTpacCount > 0) {
        reasonParts.push(`${c.recentTpacCount} recent TPAC (−${fairnessPenalty} fairness)`);
      }

      return {
        userId: c.userId,
        fullName: c.fullName,
        employeeCode: c.employeeCode,
        divisionCode: c.divisionCode,
        cadre: c.cadre,
        gapLevels,
        priority: c.priority,
        recentTpacCount: c.recentTpacCount,
        score,
        reason: reasonParts.join(" · "),
      };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null)
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      if (b.gapLevels !== a.gapLevels) return b.gapLevels - a.gapLevels;
      if (a.recentTpacCount !== b.recentTpacCount) return a.recentTpacCount - b.recentTpacCount;
      return a.fullName.localeCompare(b.fullName);
    });

  return scored.map((item, idx) => ({
    ...item,
    rank: idx + 1,
    recommendedSeat: idx < safeOpenSeats,
  }));
}

export type CourseEffectivenessFlag =
  | "LOW_MASTERY_AFTER_COMPLETION"
  | "EFFECTIVE"
  | "PENDING_VERIFICATION";

export interface CourseEffectivenessInput {
  catalogItemId: string;
  externalId: string;
  courseTitle: string;
  source: string;
  competencyCode: string;
  completionCount: number;
  verifiedScores: number[];
}

export interface CourseEffectivenessRow {
  catalogItemId: string;
  externalId: string;
  courseTitle: string;
  source: string;
  competencyCode: string;
  completionCount: number;
  verifiedAttemptCount: number;
  avgPostMasteryPercent: number | null;
  status: CourseEffectivenessFlag;
}

/**
 * Identifies courses with completions where subsequent verified diagnostic/exam
 * mastery averages below 65% (LOW_MASTERY_AFTER_COMPLETION).
 */
export function detectLowMasteryCourses(
  rows: readonly CourseEffectivenessInput[]
): CourseEffectivenessRow[] {
  const rankWeight: Record<CourseEffectivenessFlag, number> = {
    LOW_MASTERY_AFTER_COMPLETION: 0,
    PENDING_VERIFICATION: 1,
    EFFECTIVE: 2,
  };

  return rows
    .filter((r) => r.completionCount > 0)
    .map((r) => {
      const count = r.verifiedScores.length;
      if (count === 0) {
        return {
          catalogItemId: r.catalogItemId,
          externalId: r.externalId,
          courseTitle: r.courseTitle,
          source: r.source,
          competencyCode: r.competencyCode,
          completionCount: r.completionCount,
          verifiedAttemptCount: 0,
          avgPostMasteryPercent: null,
          status: "PENDING_VERIFICATION" as const,
        };
      }
      const avg = Number(
        (r.verifiedScores.reduce((s, n) => s + n, 0) / count).toFixed(1)
      );
      return {
        catalogItemId: r.catalogItemId,
        externalId: r.externalId,
        courseTitle: r.courseTitle,
        source: r.source,
        competencyCode: r.competencyCode,
        completionCount: r.completionCount,
        verifiedAttemptCount: count,
        avgPostMasteryPercent: avg,
        status: avg < 65 ? ("LOW_MASTERY_AFTER_COMPLETION" as const) : ("EFFECTIVE" as const),
      };
    })
    .sort((a, b) => {
      const diff = rankWeight[a.status] - rankWeight[b.status];
      if (diff !== 0) return diff;
      if (a.avgPostMasteryPercent !== null && b.avgPostMasteryPercent !== null) {
        return a.avgPostMasteryPercent - b.avgPostMasteryPercent;
      }
      return b.completionCount - a.completionCount;
    });
}
