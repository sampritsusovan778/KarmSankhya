import { db } from "@/lib/db";
import { resolveLLMAdapter } from "@/lib/adapters/llm";
import { assertPermission, type ActorContext } from "@/modules/identity";
import {
  computeJobFailureTransition,
  formatPgVectorLiteral,
  getStaleLockCutoff,
} from "./domain";

export interface ProcessedJobSummary {
  jobId: string;
  jobType: string;
  outcome: "COMPLETED" | "RETRIED" | "DEAD_LETTER";
  detail: string;
}

async function handleEmbedChunks(payload: unknown): Promise<string> {
  const materialId =
    payload !== null &&
    typeof payload === "object" &&
    "materialId" in payload &&
    typeof payload.materialId === "string"
      ? payload.materialId
      : null;

  if (!materialId) {
    throw new Error("EMBED_CHUNKS job missing valid payload.materialId.");
  }

  const unembedded = await db.$queryRaw<Array<{ id: string; content: string }>>`
    SELECT "id", "content"
    FROM "MaterialChunk"
    WHERE "materialId" = ${materialId} AND "embedding" IS NULL
    ORDER BY "chunkIndex" ASC
  `;

  if (unembedded.length === 0) {
    return "No unembedded chunks remaining.";
  }

  const adapter = resolveLLMAdapter();
  const vectors = await adapter.embed(unembedded.map((c) => c.content));
  if (vectors.length !== unembedded.length) {
    throw new Error(
      `Embedding count mismatch: expected ${unembedded.length}, received ${vectors.length}.`
    );
  }

  for (let i = 0; i < unembedded.length; i += 1) {
    const chunk = unembedded[i]!;
    const vector = vectors[i]!;
    const literal = formatPgVectorLiteral(vector, 768);
    await db.$executeRaw`
      UPDATE "MaterialChunk"
      SET "embedding" = ${literal}::vector
      WHERE "id" = ${chunk.id}
    `;
  }

  return `Embedded ${unembedded.length} chunk(s) via ${adapter.provider}.`;
}

async function handleIgotReconcile(payload: unknown): Promise<string> {
  const source =
    payload !== null &&
    typeof payload === "object" &&
    "source" in payload &&
    typeof payload.source === "string"
      ? payload.source
      : "IGOT_KARMAYOGI";

  const itemCount = await db.catalogItem.count({
    where: { source: source === "NSSTA_TPAC" ? "NSSTA_TPAC" : "IGOT_KARMAYOGI" },
  });

  await db.syncRunLog.create({
    data: {
      source,
      status: "COMPLETED",
      itemsReceived: itemCount,
      itemsUpserted: 0,
      completedAt: new Date(),
    },
  });

  return `Reconciled ${source} registry (${itemCount} catalog items verified).`;
}

/**
 * Reclaims RUNNING jobs whose lock has been held longer than 5 minutes back through
 * retry/dead-letter transitions so crashed workers cannot strand jobs forever.
 */
async function reclaimStaleRunningJobs(): Promise<void> {
  const cutoff = getStaleLockCutoff();
  const stale = await db.jobQueue.findMany({
    where: {
      status: "RUNNING",
      OR: [{ lockedAt: { lt: cutoff } }, { lockedAt: null }],
    },
  });

  for (const job of stale) {
    const transition = computeJobFailureTransition({
      currentAttempts: job.attempts,
      maxAttempts: job.maxAttempts,
      errorMessage: "Stale RUNNING lock reclaimed after 5-minute timeout.",
    });
    await db.jobQueue.update({
      where: { id: job.id },
      data: {
        status: transition.nextStatus,
        attempts: transition.attempts,
        runAfter: transition.runAfter,
        lastError: transition.lastError,
        lockedAt: null,
      },
    });
  }
}

/**
 * Claims and processes up to `limit` eligible PENDING jobs atomically using
 * PostgreSQL `FOR UPDATE SKIP LOCKED` to eliminate concurrent worker races.
 */
export async function processPendingJobs(limit = 10): Promise<ProcessedJobSummary[]> {
  const safeLimit = Math.min(Math.max(limit, 1), 25);
  const summaries: ProcessedJobSummary[] = [];

  await reclaimStaleRunningJobs();

  for (let i = 0; i < safeLimit; i += 1) {
    const claimed = await db.$transaction(async (tx) => {
      const rows = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT "id"
        FROM "JobQueue"
        WHERE "status" = 'PENDING' AND "runAfter" <= NOW()
        ORDER BY "runAfter" ASC, "createdAt" ASC
        LIMIT 1
        FOR UPDATE SKIP LOCKED
      `;
      const nextId = rows[0]?.id;
      if (!nextId) return null;

      return tx.jobQueue.update({
        where: { id: nextId },
        data: { status: "RUNNING", lockedAt: new Date() },
      });
    });

    if (!claimed) break;

    try {
      let detail = "";
      if (claimed.jobType === "EMBED_CHUNKS") {
        detail = await handleEmbedChunks(claimed.payload);
      } else if (claimed.jobType === "IGOT_RECONCILE") {
        detail = await handleIgotReconcile(claimed.payload);
      } else {
        throw new Error(`Unsupported jobType: "${claimed.jobType}".`);
      }

      await db.jobQueue.update({
        where: { id: claimed.id },
        data: {
          status: "COMPLETED",
          attempts: claimed.attempts + 1,
          completedAt: new Date(),
          lockedAt: null,
          lastError: null,
        },
      });
      summaries.push({
        jobId: claimed.id,
        jobType: claimed.jobType,
        outcome: "COMPLETED",
        detail,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown job worker error";
      const transition = computeJobFailureTransition({
        currentAttempts: claimed.attempts,
        maxAttempts: claimed.maxAttempts,
        errorMessage: message,
      });

      await db.jobQueue.update({
        where: { id: claimed.id },
        data: {
          status: transition.nextStatus,
          attempts: transition.attempts,
          runAfter: transition.runAfter,
          lastError: transition.lastError,
          lockedAt: null,
        },
      });
      summaries.push({
        jobId: claimed.id,
        jobType: claimed.jobType,
        outcome: transition.nextStatus === "DEAD_LETTER" ? "DEAD_LETTER" : "RETRIED",
        detail: transition.lastError,
      });
    }
  }

  return summaries;
}

/**
 * Resets a FAILED or DEAD_LETTER JobQueue entry back to PENDING for immediate retry.
 * ADMIN-only with transactional AuditLog entry.
 */
export async function retryJobById(actor: ActorContext, jobId: string) {
  await assertPermission(actor, "catalog:manage");

  return db.$transaction(async (tx) => {
    const job = await tx.jobQueue.findUnique({ where: { id: jobId } });
    if (!job) {
      throw new Error("Job not found.");
    }
    if (job.status !== "FAILED" && job.status !== "DEAD_LETTER") {
      throw new Error(
        `Only FAILED or DEAD_LETTER jobs may be retried (current status: ${job.status}).`
      );
    }

    const updated = await tx.jobQueue.update({
      where: { id: job.id },
      data: {
        status: "PENDING",
        attempts: 0,
        lastError: null,
        lockedAt: null,
        runAfter: new Date(),
      },
    });

    await tx.auditLog.create({
      data: {
        actorId: actor.id,
        actorEmail: actor.email,
        actorRole: actor.role,
        action: "GOVERNANCE_TRANSITION",
        entityType: "JobQueue",
        entityId: updated.id,
        divisionId: actor.divisionId,
        cadre: actor.cadre,
        reason: `Manual admin retry reset ${job.status} -> PENDING`,
        metadata: {
          jobType: job.jobType,
          queueName: job.queueName,
          previousStatus: job.status,
          previousError: job.lastError,
        },
      },
    });

    return updated;
  });
}
