import { z } from "zod";
import type { BenchmarkKind, CompetencyDomain, EffectiveCompetencyResult } from "./domain";

export type GapPriority = "CRITICAL" | "HIGH" | "MEDIUM" | "LOW" | "MET";

export interface BenchmarkTargetInput {
  benchmarkId: string;
  competencyId: string;
  competencyCode: string;
  competencyNameEn: string;
  competencyNameHi: string;
  domain: CompetencyDomain;
  kind: BenchmarkKind;
  targetLevel: number;
  isMandatory: boolean;
  divisionCode: string | null;
}

export interface GapItem {
  benchmarkId: string;
  competencyId: string;
  competencyCode: string;
  competencyNameEn: string;
  competencyNameHi: string;
  domain: CompetencyDomain;
  kind: BenchmarkKind;
  divisionCode: string | null;
  isMandatory: boolean;
  targetLevel: number;
  effectiveLevel: number | null;
  confidence: number;
  gapLevels: number;
  priority: GapPriority;
  needsDiagnostic: boolean;
  diagnosticReason: string | null;
  isExpired: boolean;
  isLowConfidence: boolean;
}

export interface GapSummary {
  totalBenchmarks: number;
  metCount: number;
  gapCount: number;
  criticalCount: number;
  diagnosticRecommendedCount: number;
  readinessPercent: number;
  byLens: Record<BenchmarkKind, { total: number; met: number; gaps: number }>;
  items: GapItem[];
}

const LENS_WEIGHT: Record<BenchmarkKind, number> = {
  CURRENT_ROLE: 3,
  DIVISIONAL_MANDATE: 2,
  CAREER_PROGRESSION: 1,
};

const PRIORITY_RANK: Record<GapPriority, number> = {
  CRITICAL: 0,
  HIGH: 1,
  MEDIUM: 2,
  LOW: 3,
  MET: 4,
};

function classifyPriority(
  gapLevels: number,
  isMandatory: boolean,
  kind: BenchmarkKind,
  isExpired: boolean,
  effectiveLevel: number | null
): GapPriority {
  if (gapLevels <= 0 && !isExpired && effectiveLevel !== null) {
    return "MET";
  }
  if (effectiveLevel === null && isMandatory && kind === "CURRENT_ROLE") {
    return "CRITICAL";
  }
  if (gapLevels >= 2 && (isMandatory || kind === "CURRENT_ROLE")) {
    return "CRITICAL";
  }
  if (gapLevels >= 1 && (kind === "CURRENT_ROLE" || kind === "DIVISIONAL_MANDATE")) {
    return isExpired ? "CRITICAL" : "HIGH";
  }
  if (gapLevels >= 1) {
    return "MEDIUM";
  }
  if (isExpired) {
    return "HIGH";
  }
  return "LOW";
}

/**
 * Pure deterministic gap engine evaluating an official's effective competency levels
 * across CURRENT_ROLE, DIVISIONAL_MANDATE, and CAREER_PROGRESSION benchmarks.
 */
export function computeGapSummary(
  benchmarks: readonly BenchmarkTargetInput[],
  effectiveByCompetency: ReadonlyMap<string, EffectiveCompetencyResult>
): GapSummary {
  const byLens: Record<BenchmarkKind, { total: number; met: number; gaps: number }> = {
    CURRENT_ROLE: { total: 0, met: 0, gaps: 0 },
    CAREER_PROGRESSION: { total: 0, met: 0, gaps: 0 },
    DIVISIONAL_MANDATE: { total: 0, met: 0, gaps: 0 },
  };

  const items: GapItem[] = benchmarks.map((bm) => {
    const eff = effectiveByCompetency.get(bm.competencyId);
    const effectiveLevel = eff?.effectiveLevel ?? null;
    const confidence = eff?.confidence ?? 0;
    const isExpired = eff?.isExpired ?? false;
    const isLowConfidence = eff?.isLowConfidence ?? true;
    const numericCurrent = effectiveLevel ?? 0;
    const gapLevels = Math.max(0, bm.targetLevel - numericCurrent);

    let diagnosticReason: string | null = null;
    if (effectiveLevel === null && isExpired) {
      diagnosticReason = "Prior evidence expired — re-verify competency.";
    } else if (effectiveLevel === null) {
      diagnosticReason = "No verified evidence recorded yet.";
    } else if (isLowConfidence) {
      diagnosticReason = `Low confidence (${Math.round(confidence * 100)}%) — verify with diagnostic.`;
    } else if (isExpired) {
      diagnosticReason = "Validity window elapsed.";
    }

    const needsDiagnostic = diagnosticReason !== null;
    const priority = classifyPriority(
      gapLevels,
      bm.isMandatory,
      bm.kind,
      isExpired,
      effectiveLevel
    );

    byLens[bm.kind].total += 1;
    if (gapLevels === 0 && effectiveLevel !== null && !isExpired) {
      byLens[bm.kind].met += 1;
    } else {
      byLens[bm.kind].gaps += 1;
    }

    return {
      benchmarkId: bm.benchmarkId,
      competencyId: bm.competencyId,
      competencyCode: bm.competencyCode,
      competencyNameEn: bm.competencyNameEn,
      competencyNameHi: bm.competencyNameHi,
      domain: bm.domain,
      kind: bm.kind,
      divisionCode: bm.divisionCode,
      isMandatory: bm.isMandatory,
      targetLevel: bm.targetLevel,
      effectiveLevel,
      confidence,
      gapLevels,
      priority,
      needsDiagnostic,
      diagnosticReason,
      isExpired,
      isLowConfidence,
    };
  });

  items.sort((a, b) => {
    const pDiff = PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
    if (pDiff !== 0) return pDiff;
    const gDiff = b.gapLevels - a.gapLevels;
    if (gDiff !== 0) return gDiff;
    const wDiff = LENS_WEIGHT[b.kind] - LENS_WEIGHT[a.kind];
    if (wDiff !== 0) return wDiff;
    return a.competencyCode.localeCompare(b.competencyCode);
  });

  const totalBenchmarks = items.length;
  const metCount = items.filter((i) => i.priority === "MET").length;
  const gapCount = items.filter((i) => i.gapLevels > 0).length;
  const criticalCount = items.filter((i) => i.priority === "CRITICAL").length;
  const diagnosticRecommendedCount = items.filter((i) => i.needsDiagnostic).length;
  const readinessPercent =
    totalBenchmarks === 0 ? 0 : Math.round((metCount / totalBenchmarks) * 100);

  return {
    totalBenchmarks,
    metCount,
    gapCount,
    criticalCount,
    diagnosticRecommendedCount,
    readinessPercent,
    byLens,
    items,
  };
}

export interface DiagnosticQuestionKey {
  id: string;
  targetLevel: number;
  correctIndex: number;
  explanation: string;
}

export interface ScoredDiagnosticResult {
  questionCount: number;
  correctCount: number;
  scorePercent: number;
  derivedLevel: number;
  breakdown: Array<{
    questionId: string;
    selectedIndex: number;
    correctIndex: number;
    isCorrect: boolean;
    explanation: string;
  }>;
}

/**
 * Pure deterministic blueprint-locked diagnostic scorer.
 * Maps accuracy directly to L1–L4 (L5 requires supervisor/SME verification).
 */
export function scoreDiagnosticAttempt(
  questions: readonly DiagnosticQuestionKey[],
  answers: ReadonlyMap<string, number>
): ScoredDiagnosticResult {
  if (questions.length === 0) {
    throw new Error("Cannot score a diagnostic with zero questions.");
  }

  let correctCount = 0;
  const breakdown = questions.map((q) => {
    const selectedIndex = answers.get(q.id) ?? -1;
    const isCorrect = selectedIndex === q.correctIndex;
    if (isCorrect) correctCount += 1;
    return {
      questionId: q.id,
      selectedIndex,
      correctIndex: q.correctIndex,
      isCorrect,
      explanation: q.explanation,
    };
  });

  const scorePercent = Number(((correctCount / questions.length) * 100).toFixed(1));
  let derivedLevel = 1;
  if (scorePercent >= 85) {
    derivedLevel = 4;
  } else if (scorePercent >= 65) {
    derivedLevel = 3;
  } else if (scorePercent >= 40) {
    derivedLevel = 2;
  }

  return {
    questionCount: questions.length,
    correctCount,
    scorePercent,
    derivedLevel,
    breakdown,
  };
}

export const diagnosticSubmitSchema = z.object({
  competencyCode: z.string().trim().min(2).max(64).toUpperCase(),
  answers: z
    .array(
      z.object({
        questionId: z.string().min(1),
        selectedIndex: z.number().int().min(0).max(3),
      })
    )
    .min(1),
});
