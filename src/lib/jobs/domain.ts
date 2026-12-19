export const STALE_LOCK_TIMEOUT_MS = 5 * 60 * 1000; // 5 minutes

export interface JobFailureTransition {
  nextStatus: "PENDING" | "DEAD_LETTER";
  attempts: number;
  runAfter: Date;
  lastError: string;
}

/**
 * Pure helper computing the cutoff timestamp before which a RUNNING job lock
 * is considered stale and eligible for reclamation.
 */
export function getStaleLockCutoff(
  now: Date = new Date(),
  timeoutMs: number = STALE_LOCK_TIMEOUT_MS
): Date {
  return new Date(now.getTime() - timeoutMs);
}

/**
 * Pure predicate indicating whether a RUNNING job lock has expired.
 */
export function isLockStale(
  lockedAt: Date | null,
  now: Date = new Date(),
  timeoutMs: number = STALE_LOCK_TIMEOUT_MS
): boolean {
  if (lockedAt === null) return true;
  return lockedAt.getTime() < getStaleLockCutoff(now, timeoutMs).getTime();
}

/**
 * Pure retry/backoff/dead-letter state transition calculator for JobQueue.
 * Exponential backoff: base 30s * 2^(attempt-1), capped at 15 minutes.
 */
export function computeJobFailureTransition(input: {
  currentAttempts: number;
  maxAttempts: number;
  errorMessage: string;
  now?: Date;
}): JobFailureTransition {
  const now = input.now ?? new Date();
  const attempts = input.currentAttempts + 1;
  const trimmedError = input.errorMessage.slice(0, 1000);

  if (attempts >= input.maxAttempts) {
    return {
      nextStatus: "DEAD_LETTER",
      attempts,
      runAfter: now,
      lastError: trimmedError,
    };
  }

  const backoffSeconds = Math.min(900, 30 * 2 ** (attempts - 1));
  return {
    nextStatus: "PENDING",
    attempts,
    runAfter: new Date(now.getTime() + backoffSeconds * 1000),
    lastError: trimmedError,
  };
}

/**
 * Validates and formats a numeric vector array as a pgvector literal string `[x,y,...]`.
 */
export function formatPgVectorLiteral(values: readonly number[], expectedDim = 768): string {
  if (values.length !== expectedDim) {
    throw new Error(
      `Embedding dimension mismatch: expected ${expectedDim}, received ${values.length}.`
    );
  }
  for (const v of values) {
    if (!Number.isFinite(v)) {
      throw new Error("Embedding vector contains non-finite numeric value.");
    }
  }
  return `[${values.join(",")}]`;
}
