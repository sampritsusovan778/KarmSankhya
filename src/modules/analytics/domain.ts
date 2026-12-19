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
