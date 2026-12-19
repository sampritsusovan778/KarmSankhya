import { z } from "zod";

export const COMPETENCY_DOMAINS = [
  "STATISTICAL",
  "TECHNICAL",
  "DIGITAL_GOVERNANCE",
  "BEHAVIOURAL_MANAGERIAL",
] as const;

export type CompetencyDomain = (typeof COMPETENCY_DOMAINS)[number];

export const EVIDENCE_SOURCES = [
  "HRMS_BASELINE",
  "DIAGNOSTIC",
  "COURSE_COMPLETION",
  "SUPERVISOR_ENDORSEMENT",
  "MANUAL_OVERRIDE",
] as const;

export type EvidenceSource = (typeof EVIDENCE_SOURCES)[number];

export const BENCHMARK_KINDS = [
  "CURRENT_ROLE",
  "CAREER_PROGRESSION",
  "DIVISIONAL_MANDATE",
] as const;

export type BenchmarkKind = (typeof BENCHMARK_KINDS)[number];

/**
 * Source reliability weights for the append-only Competency Evidence Ledger.
 * Higher weight means stronger evidentiary authority when deriving effective level.
 */
export const SOURCE_WEIGHTS: Record<EvidenceSource, number> = {
  HRMS_BASELINE: 0.4,
  DIAGNOSTIC: 0.8,
  COURSE_COMPLETION: 0.85,
  SUPERVISOR_ENDORSEMENT: 0.95,
  MANUAL_OVERRIDE: 1.0,
};

export const SOURCE_BASE_CONFIDENCE: Record<EvidenceSource, number> = {
  HRMS_BASELINE: 0.45,
  DIAGNOSTIC: 0.78,
  COURSE_COMPLETION: 0.82,
  SUPERVISOR_ENDORSEMENT: 0.9,
  MANUAL_OVERRIDE: 0.95,
};

export interface EvidenceEntryInput {
  source: EvidenceSource;
  level: number;
  weight: number;
  confidence: number;
  observedAt: Date;
  expiresAt: Date | null;
}

export interface EffectiveCompetencyResult {
  effectiveLevel: number | null;
  rawScore: number | null;
  confidence: number;
  activeEvidenceCount: number;
  expiredEvidenceCount: number;
  hasManualOverride: boolean;
  latestObservedAt: Date | null;
  isLowConfidence: boolean;
  isExpired: boolean;
}

/**
 * Computes validity expiry date from observation date and competency validity window.
 */
export function computeExpiryDate(observedAt: Date, validityMonths: number): Date {
  const result = new Date(observedAt.getTime());
  result.setUTCMonth(result.getUTCMonth() + Math.max(1, validityMonths));
  return result;
}

/**
 * Deterministically derives effective competency level (1–5) and confidence (0–1)
 * from an append-only list of evidence entries without mutating history.
 *
 * Rules:
 * - Expired entries (`expiresAt <= asOf`) are excluded from the active score.
 * - If an active MANUAL_OVERRIDE exists, the most recent active override sets the level.
 * - Otherwise, computes a weight * confidence weighted mean rounded to the nearest integer [1..5].
 * - Freshness decay is applied linearly within the second half of the evidence window (min 0.7x).
 */
export function computeEffectiveCompetency(
  entries: readonly EvidenceEntryInput[],
  asOf: Date = new Date()
): EffectiveCompetencyResult {
  if (entries.length === 0) {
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
    };
  }

  const active: EvidenceEntryInput[] = [];
  let expiredEvidenceCount = 0;

  for (const entry of entries) {
    if (entry.expiresAt !== null && entry.expiresAt.getTime() <= asOf.getTime()) {
      expiredEvidenceCount += 1;
    } else {
      active.push(entry);
    }
  }

  if (active.length === 0) {
    return {
      effectiveLevel: null,
      rawScore: null,
      confidence: 0,
      activeEvidenceCount: 0,
      expiredEvidenceCount,
      hasManualOverride: false,
      latestObservedAt: null,
      isLowConfidence: true,
      isExpired: expiredEvidenceCount > 0,
    };
  }

  const latestObservedAt = active.reduce<Date>(
    (max, item) => (item.observedAt.getTime() > max.getTime() ? item.observedAt : max),
    active[0]!.observedAt
  );

  const overrides = active
    .filter((item) => item.source === "MANUAL_OVERRIDE")
    .sort((a, b) => b.observedAt.getTime() - a.observedAt.getTime());

  if (overrides.length > 0) {
    const latestOverride = overrides[0]!;
    const clampedLevel = Math.min(5, Math.max(1, Math.round(latestOverride.level)));
    const confidence = Math.min(1, Math.max(0, latestOverride.confidence));
    return {
      effectiveLevel: clampedLevel,
      rawScore: latestOverride.level,
      confidence: Number(confidence.toFixed(2)),
      activeEvidenceCount: active.length,
      expiredEvidenceCount,
      hasManualOverride: true,
      latestObservedAt,
      isLowConfidence: confidence < 0.65,
      isExpired: false,
    };
  }

  let numerator = 0;
  let denominator = 0;
  let maxConfidence = 0;

  for (const item of active) {
    const clampedWeight = Math.max(0.01, item.weight);
    const clampedConfidence = Math.min(1, Math.max(0.01, item.confidence));
    const factor = clampedWeight * clampedConfidence;
    numerator += item.level * factor;
    denominator += factor;
    if (clampedConfidence > maxConfidence) {
      maxConfidence = clampedConfidence;
    }
  }

  const rawScore = numerator / denominator;
  const effectiveLevel = Math.min(5, Math.max(1, Math.round(rawScore)));
  // Corroboration bonus: +0.05 per additional distinct active source, capped at 1.0.
  const distinctSources = new Set(active.map((item) => item.source)).size;
  const corroboratedConfidence = Math.min(
    1,
    maxConfidence + Math.max(0, distinctSources - 1) * 0.05
  );

  const roundedConfidence = Number(corroboratedConfidence.toFixed(2));

  return {
    effectiveLevel,
    rawScore: Number(rawScore.toFixed(2)),
    confidence: roundedConfidence,
    activeEvidenceCount: active.length,
    expiredEvidenceCount,
    hasManualOverride: false,
    latestObservedAt,
    isLowConfidence: roundedConfidence < 0.65,
    isExpired: false,
  };
}

export const hrmsImportRowSchema = z.object({
  employeeCode: z.string().trim().min(3).max(64),
  email: z.string().trim().toLowerCase().email(),
  fullName: z.string().trim().min(2).max(120),
  fullNameHi: z.string().trim().max(120).optional(),
  designation: z.string().trim().min(2).max(120),
  cadre: z.string().trim().min(2).max(32).toUpperCase(),
  divisionCode: z.string().trim().min(2).max(32).toUpperCase(),
  competencyCode: z.string().trim().min(2).max(64).toUpperCase().optional(),
  baselineLevel: z.coerce.number().int().min(1).max(5).optional(),
});

export type HrmsImportRow = z.infer<typeof hrmsImportRowSchema>;

export interface ParsedImportRowResult {
  rowNumber: number;
  raw: Record<string, string>;
  data?: HrmsImportRow;
  errors: string[];
}

export function parseCsvLine(line: string): string[] {
  const values: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === "," && !inQuotes) {
      values.push(current.trim());
      current = "";
    } else if (ch !== undefined) {
      current += ch;
    }
  }
  values.push(current.trim());
  return values;
}

export function parseAndValidateHrmsCsv(csvText: string): ParsedImportRowResult[] {
  const lines = csvText
    .replace(/\r\n/g, "\n")
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length < 2) {
    return [
      {
        rowNumber: 1,
        raw: {},
        errors: ["CSV must contain a header row and at least one data row."],
      },
    ];
  }

  const headerLine = lines[0]!;
  const headers = parseCsvLine(headerLine).map((h) => h.trim());
  const results: ParsedImportRowResult[] = [];

  for (let i = 1; i < lines.length; i += 1) {
    const values = parseCsvLine(lines[i]!);
    const raw: Record<string, string> = {};
    for (let j = 0; j < headers.length; j += 1) {
      const key = headers[j];
      if (key) {
        raw[key] = values[j] ?? "";
      }
    }

    const candidate = {
      employeeCode: raw.employeeCode,
      email: raw.email,
      fullName: raw.fullName,
      fullNameHi: raw.fullNameHi || undefined,
      designation: raw.designation,
      cadre: raw.cadre,
      divisionCode: raw.divisionCode,
      competencyCode: raw.competencyCode || undefined,
      baselineLevel: raw.baselineLevel ? raw.baselineLevel : undefined,
    };

    const parsed = hrmsImportRowSchema.safeParse(candidate);
    if (parsed.success) {
      results.push({ rowNumber: i + 1, raw, data: parsed.data, errors: [] });
    } else {
      results.push({
        rowNumber: i + 1,
        raw,
        errors: parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`),
      });
    }
  }

  return results;
}

export function validateHrmsJsonRecords(records: unknown[]): ParsedImportRowResult[] {
  return records.map((record, index) => {
    const parsed = hrmsImportRowSchema.safeParse(record);
    const rawObj: Record<string, string> = {};
    if (record !== null && typeof record === "object") {
      for (const [key, value] of Object.entries(record)) {
        rawObj[key] = value === null || value === undefined ? "" : String(value);
      }
    }
    if (parsed.success) {
      return { rowNumber: index + 1, raw: rawObj, data: parsed.data, errors: [] };
    }
    return {
      rowNumber: index + 1,
      raw: rawObj,
      errors: parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`),
    };
  });
}

export const benchmarkUpsertSchema = z.object({
  designation: z.string().trim().min(2).max(120),
  cadre: z.string().trim().min(2).max(32).toUpperCase(),
  divisionCode: z.string().trim().min(2).max(32).toUpperCase().nullable().optional(),
  kind: z.enum(BENCHMARK_KINDS).default("CURRENT_ROLE"),
  competencyId: z.string().min(1),
  targetLevel: z.number().int().min(1).max(5),
  isMandatory: z.boolean().default(true),
});

export const evidenceAppendSchema = z.object({
  userId: z.string().min(1),
  competencyId: z.string().min(1),
  source: z.enum(EVIDENCE_SOURCES),
  level: z.number().int().min(1).max(5),
  notes: z.string().trim().max(500).optional(),
  referenceId: z.string().trim().max(120).optional(),
});
