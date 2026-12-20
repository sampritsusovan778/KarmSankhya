import { z } from "zod";

export const QUESTION_STATUSES = ["DRAFT", "APPROVED", "ACTIVE", "RETIRED"] as const;
export type QuestionStatus = (typeof QUESTION_STATUSES)[number];

export const BLOOMS_LEVELS = [
  "REMEMBER",
  "UNDERSTAND",
  "APPLY",
  "ANALYZE",
  "EVALUATE",
  "CREATE",
] as const;
export type BloomsLevel = (typeof BLOOMS_LEVELS)[number];

/**
 * Strict SME governance lifecycle state machine:
 * DRAFT -> APPROVED -> ACTIVE -> RETIRED (and RETIRED can stay retired).
 * Direct DRAFT -> ACTIVE jumps are forbidden.
 */
const ALLOWED_TRANSITIONS: Record<QuestionStatus, readonly QuestionStatus[]> = {
  DRAFT: ["APPROVED", "RETIRED"],
  APPROVED: ["ACTIVE", "RETIRED", "DRAFT"],
  ACTIVE: ["RETIRED"],
  RETIRED: [],
};

export function canTransitionQuestionStatus(
  from: QuestionStatus,
  to: QuestionStatus
): boolean {
  return ALLOWED_TRANSITIONS[from].includes(to);
}

export const generatedMcqSchema = z.object({
  items: z
    .array(
      z.object({
        stem: z.string().min(15).max(500),
        options: z.array(z.string().min(1).max(240)).length(4),
        correctIndex: z.number().int().min(0).max(3),
        explanations: z.array(z.string().min(5).max(400)).length(4),
        bloomsLevel: z.enum(BLOOMS_LEVELS),
      })
    )
    .min(1)
    .max(5),
});

export const materialUploadSchema = z.object({
  title: z.string().trim().min(3).max(200),
  fileName: z.string().trim().min(3).max(200),
  sourceType: z.enum(["PDF", "DOCX", "PPTX", "TRANSCRIPT"]),
  competencyId: z.string().min(1),
  content: z.string().trim().min(40).max(100000),
});

export const generateMcqRequestSchema = z.object({
  materialId: z.string().min(1),
  chunkId: z.string().min(1),
  count: z.number().int().min(1).max(5).default(2),
});

export const questionTransitionSchema = z.object({
  nextStatus: z.enum(QUESTION_STATUSES),
  reviewNote: z.string().trim().max(500).optional(),
  stem: z.string().trim().min(10).max(500).optional(),
  options: z.array(z.string().trim().min(1).max(240)).length(4).optional(),
  correctIndex: z.number().int().min(0).max(3).optional(),
  explanations: z.array(z.string().trim().min(1).max(400)).length(4).optional(),
  bloomsLevel: z.enum(BLOOMS_LEVELS).optional(),
});

export const manualQuestionSchema = z.object({
  sourceChunkId: z.string().min(1),
  competencyId: z.string().min(1),
  stem: z.string().trim().min(10).max(500),
  options: z.array(z.string().trim().min(1).max(240)).length(4),
  correctIndex: z.number().int().min(0).max(3),
  explanations: z.array(z.string().trim().min(5).max(400)).length(4),
  bloomsLevel: z.enum(BLOOMS_LEVELS).default("UNDERSTAND"),
  reviewNote: z.string().trim().max(500).optional(),
});

export const attemptResolutionSchema = z.object({
  decision: z.enum(["APPROVE_CREDIT", "INVALIDATE"]),
  reviewNote: z.string().trim().min(5).max(500),
});

export type AttemptResolutionDecision = z.infer<typeof attemptResolutionSchema>["decision"];

/**
 * Pure guard: only FLAGGED or AUTO_SUBMITTED proctored attempts may be resolved by SME/Admin.
 */
export function canResolveProctoringStatus(status: string): boolean {
  return status === "FLAGGED" || status === "AUTO_SUBMITTED";
}

export function resolveNextProctoringStatus(
  currentStatus: string,
  decision: AttemptResolutionDecision
): "REVIEWED_APPROVED" | "INVALIDATED" {
  if (!canResolveProctoringStatus(currentStatus)) {
    throw new Error(
      `Attempt with proctoringStatus "${currentStatus}" cannot be resolved (must be FLAGGED or AUTO_SUBMITTED).`
    );
  }
  return decision === "APPROVE_CREDIT" ? "REVIEWED_APPROVED" : "INVALIDATED";
}

export const PROCTORING_EVENT_TYPES = [
  "TAB_SWITCH",
  "WINDOW_BLUR",
  "FULLSCREEN_EXIT",
  "NO_FACE",
  "MULTIPLE_FACES",
  "CAMERA_LOST",
  "CLIPBOARD_BLOCKED",
  "DEVTOOLS_SHORTCUT",
  "BLOCKED_SHORTCUT",
  "TIMER_EXPIRED",
] as const;

export type ProctoringEventType = (typeof PROCTORING_EVENT_TYPES)[number];

export const proctoringEventSchema = z.object({
  type: z.enum(PROCTORING_EVENT_TYPES),
  timestamp: z.string().min(1).max(64),
  detail: z.string().max(240).default(""),
  message: z.string().max(240).optional(),
  strikeNumber: z.number().int().min(0).optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
});

export type ProctoringEvent = z.infer<typeof proctoringEventSchema>;

export const examStartSchema = z.object({
  title: z.string().trim().min(3).max(160).default("Proctored Competency Assessment"),
  durationMinutes: z.number().int().min(5).max(120).optional(),
});

export const examViolationSchema = z.object({
  attemptId: z.string().min(1),
  type: z.enum(PROCTORING_EVENT_TYPES),
  message: z.string().trim().min(1).max(240),
  metadata: z.record(z.string(), z.unknown()).optional(),
});

export const examSubmitByAttemptSchema = z.object({
  attemptId: z.string().min(1).optional(),
  title: z.string().trim().min(3).max(160).default("Governed Competency Assessment"),
  reason: z.string().trim().max(100).optional(),
  autoSubmitted: z.boolean().default(false),
  proctoringEvents: z.array(proctoringEventSchema).max(50).default([]),
  answers: z
    .array(
      z.object({
        questionId: z.string().min(1),
        selectedIndex: z.number().int().min(-1).max(3),
      })
    )
    .min(1),
});

/**
 * Pure deterministic Fisher-Yates shuffle helper for persisting question order per attempt.
 */
export function shuffleQuestionIds(
  ids: readonly string[],
  randomFn: () => number = Math.random
): string[] {
  const copy = [...ids];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(randomFn() * (i + 1));
    const tmp = copy[i]!;
    copy[i] = copy[j]!;
    copy[j] = tmp;
  }
  return copy;
}

/**
 * Pure server-side timer validator checking `now - startedAt <= durationMinutes + graceSeconds`.
 */
export function isAttemptOvertime(
  startedAt: Date,
  durationMinutes: number,
  now: Date = new Date(),
  graceSeconds = 30
): { isOvertime: boolean; elapsedSeconds: number; allowedSeconds: number } {
  const elapsedSeconds = Math.max(0, Math.floor((now.getTime() - startedAt.getTime()) / 1000));
  const allowedSeconds = Math.max(60, durationMinutes * 60) + Math.max(0, graceSeconds);
  return {
    isOvertime: elapsedSeconds > allowedSeconds,
    elapsedSeconds,
    allowedSeconds,
  };
}

/**
 * Pure focus-event deduplication guard so one Alt+Tab (blur + visibilitychange)
 * never double-counts as 2 strikes within the debounce window (default 1,500 ms).
 */
export function shouldCountFocusViolation(
  lastViolationTsMs: number,
  nowMs: number,
  debounceMs = 1500
): boolean {
  return nowMs - lastViolationTsMs >= debounceMs;
}

export interface FaceDebounceState {
  consecutiveBad: number;
  lastAlertType: "NO_FACE" | "MULTIPLE_FACES" | null;
  lastAlertTsMs: number;
}

export function createFaceDebounceState(): FaceDebounceState {
  return {
    consecutiveBad: 0,
    lastAlertType: null,
    lastAlertTsMs: 0,
  };
}

/**
 * Pure multi-frame CV debounce state machine:
 * - Resets immediately when a valid single face (`OK`) returns.
 * - Requires `threshold` (default 3) consecutive anomalous checks (~4.5s at 1.5s interval)
 *   before firing a violation.
 * - Enforces `cooldownMs` (default 12,000 ms) between identical CV alerts.
 */
export function stepFaceDebounce(
  prev: FaceDebounceState,
  observation: "OK" | "NO_FACE" | "MULTIPLE_FACES",
  nowMs: number,
  threshold = 3,
  cooldownMs = 12_000
): { nextState: FaceDebounceState; shouldFire: boolean } {
  if (observation === "OK") {
    return {
      nextState: { ...prev, consecutiveBad: 0 },
      shouldFire: false,
    };
  }

  const nextConsecutive = prev.consecutiveBad + 1;
  if (nextConsecutive < threshold) {
    return {
      nextState: { ...prev, consecutiveBad: nextConsecutive },
      shouldFire: false,
    };
  }

  const inCooldown =
    prev.lastAlertType === observation && nowMs - prev.lastAlertTsMs < cooldownMs;

  if (inCooldown) {
    return {
      nextState: { ...prev, consecutiveBad: 0 },
      shouldFire: false,
    };
  }

  return {
    nextState: {
      consecutiveBad: 0,
      lastAlertType: observation,
      lastAlertTsMs: nowMs,
    },
    shouldFire: true,
  };
}

export type ProctoringStatus = "CLEAN" | "FLAGGED" | "AUTO_SUBMITTED";

/**
 * Pure proctoring strike evaluator.
 * - Counts distinct violation events against `maxStrikes` (default 3).
 * - Reaching maxStrikes or explicit client auto-submit marks AUTO_SUBMITTED.
 */
export function evaluateProctoringStatus(
  events: readonly ProctoringEvent[],
  maxStrikes = 3,
  autoSubmitted = false
): { status: ProctoringStatus; violationCount: number; shouldWithholdEvidence: boolean } {
  const violationCount = events.length;
  if (autoSubmitted || violationCount >= maxStrikes) {
    return {
      status: "AUTO_SUBMITTED",
      violationCount,
      shouldWithholdEvidence: true,
    };
  }
  if (violationCount > 0) {
    return {
      status: "FLAGGED",
      violationCount,
      shouldWithholdEvidence: false,
    };
  }
  return {
    status: "CLEAN",
    violationCount: 0,
    shouldWithholdEvidence: false,
  };
}

export const examSubmitSchema = z.object({
  title: z.string().trim().min(3).max(160).default("Governed Competency Assessment"),
  autoSubmitted: z.boolean().default(false),
  proctoringEvents: z.array(proctoringEventSchema).max(50).default([]),
  answers: z
    .array(
      z.object({
        questionId: z.string().min(1),
        selectedIndex: z.number().int().min(-1).max(3),
      })
    )
    .min(1),
});

export interface ItemAttemptObservation {
  questionId: string;
  isCorrect: boolean;
  totalScorePercent: number;
}

export interface ItemTelemetryMetric {
  questionId: string;
  attempts: number;
  difficultyIndex: number; // p-value: proportion answering correctly (0..1)
  discriminationIndex: number; // upper 27% vs lower 27% (or top/bottom half for small cohorts)
  healthLabel: "TOO_HARD" | "OPTIMAL" | "TOO_EASY" | "LOW_DISCRIMINATION" | "INSUFFICIENT_DATA";
}

/**
 * Pure item telemetry math (Classical Test Theory):
 * - Difficulty index (p-value) = correctCount / attempts
 * - Discrimination index (D) = p_upper - p_lower
 */
export function computeItemTelemetry(
  observations: readonly ItemAttemptObservation[]
): ItemTelemetryMetric[] {
  const byItem = new Map<string, ItemAttemptObservation[]>();
  for (const obs of observations) {
    const list = byItem.get(obs.questionId);
    if (list) {
      list.push(obs);
    } else {
      byItem.set(obs.questionId, [obs]);
    }
  }

  const metrics: ItemTelemetryMetric[] = [];
  for (const [questionId, rows] of byItem.entries()) {
    const attempts = rows.length;
    const correctCount = rows.filter((r) => r.isCorrect).length;
    const difficultyIndex = Number((correctCount / attempts).toFixed(2));

    let discriminationIndex = 0;
    if (attempts >= 4) {
      const sorted = [...rows].sort((a, b) => b.totalScorePercent - a.totalScorePercent);
      const groupSize = Math.max(1, Math.round(attempts * 0.27));
      const upper = sorted.slice(0, groupSize);
      const lower = sorted.slice(-groupSize);
      const pUpper = upper.filter((r) => r.isCorrect).length / upper.length;
      const pLower = lower.filter((r) => r.isCorrect).length / lower.length;
      discriminationIndex = Number((pUpper - pLower).toFixed(2));
    }

    let healthLabel: ItemTelemetryMetric["healthLabel"] = "OPTIMAL";
    if (attempts < 4) {
      healthLabel = "INSUFFICIENT_DATA";
    } else if (difficultyIndex < 0.25) {
      healthLabel = "TOO_HARD";
    } else if (difficultyIndex > 0.9) {
      healthLabel = "TOO_EASY";
    } else if (discriminationIndex < 0.2) {
      healthLabel = "LOW_DISCRIMINATION";
    }

    metrics.push({
      questionId,
      attempts,
      difficultyIndex,
      discriminationIndex,
      healthLabel,
    });
  }

  return metrics.sort((a, b) => a.questionId.localeCompare(b.questionId));
}

export interface ExamCompetencyObservation {
  competencyId: string;
  isCorrect: boolean;
}

export interface DerivedCompetencyScore {
  competencyId: string;
  questionCount: number;
  correctCount: number;
  scorePercent: number;
  derivedLevel: number;
  cappedByMinItems: boolean;
}

/**
 * Pure closed-loop scoring helper: maps per-competency accuracy in a governed
 * ACTIVE assessment to an L1–L4 proficiency level (L5 requires SME/supervisor review).
 * Anti-gaming rule: when fewer than 3 questions are evaluated for a competency,
 * `derivedLevel` is capped at L2.
 */
export function deriveCompetencyLevelsFromExam(
  observations: readonly ExamCompetencyObservation[],
  totalActiveByCompetency?: ReadonlyMap<string, number>
): DerivedCompetencyScore[] {
  const byComp = new Map<string, { total: number; correct: number }>();
  for (const obs of observations) {
    const existing = byComp.get(obs.competencyId);
    if (existing) {
      existing.total += 1;
      if (obs.isCorrect) existing.correct += 1;
    } else {
      byComp.set(obs.competencyId, { total: 1, correct: obs.isCorrect ? 1 : 0 });
    }
  }

  const results: DerivedCompetencyScore[] = [];
  for (const [competencyId, counts] of byComp.entries()) {
    const scorePercent = Number(((counts.correct / counts.total) * 100).toFixed(1));
    let derivedLevel = 1;
    if (scorePercent >= 85) {
      derivedLevel = 4;
    } else if (scorePercent >= 65) {
      derivedLevel = 3;
    } else if (scorePercent >= 40) {
      derivedLevel = 2;
    }

    const activeTotal = totalActiveByCompetency?.get(competencyId);
    const incompleteActiveSet = activeTotal !== undefined && counts.total < activeTotal;
    const belowMinItems = counts.total < 3 || incompleteActiveSet;
    let cappedByMinItems = false;

    if (belowMinItems && derivedLevel > 2) {
      derivedLevel = 2;
      cappedByMinItems = true;
    }

    results.push({
      competencyId,
      questionCount: counts.total,
      correctCount: counts.correct,
      scorePercent,
      derivedLevel,
      cappedByMinItems,
    });
  }

  return results.sort((a, b) => a.competencyId.localeCompare(b.competencyId));
}
