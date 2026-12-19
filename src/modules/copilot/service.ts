import { db } from "@/lib/db";
import { resolveLLMAdapter } from "@/lib/adapters/llm";
import { formatPgVectorLiteral } from "@/lib/jobs/domain";
import { assertPermission, type ActorContext } from "@/modules/identity";
import {
  copilotStructuredAnswerSchema,
  rankApprovedChunks,
  type RankedChunk,
} from "./domain";

export type RetrievalMode = "pgvector" | "lexical_unembedded" | "none";

export interface CopilotResponse {
  supported: boolean;
  answer: string;
  provider: string | null;
  retrievalMode: RetrievalMode;
  citations: Array<{
    chunkId: string;
    citationLabel: string;
    competencyCode: string;
    excerpt: string;
    relevanceScore: number;
  }>;
}

const PGVECTOR_MIN_SIMILARITY = 0.25;

interface PgVectorRow {
  id: string;
  materialId: string;
  materialTitle: string;
  fileName: string;
  competencyCode: string;
  content: string;
  pageNumber: number | null;
  slideNumber: number | null;
  timestampRange: string | null;
  chunkIndex: number;
  similarity: number;
}

function labelForRow(c: {
  fileName: string;
  pageNumber: number | null;
  slideNumber: number | null;
  timestampRange: string | null;
  chunkIndex: number;
}): string {
  if (c.timestampRange) return `${c.fileName} [${c.timestampRange}]`;
  if (c.slideNumber !== null) return `${c.fileName}, Slide ${c.slideNumber}`;
  if (c.pageNumber !== null) return `${c.fileName}, Page ${c.pageNumber}`;
  return `${c.fileName}, Chunk ${c.chunkIndex + 1}`;
}

/**
 * Scoped RAG Study Copilot:
 * - Queries ONLY chunks belonging to `status: "APPROVED"` training materials.
 * - Uses real pgvector cosine distance (`<=>`) when embedded approved chunks exist.
 * - Falls back to lexical ranking ONLY when approved chunks have `embedding IS NULL`
 *   (explicitly flagged via `retrievalMode: "lexical_unembedded"`).
 * - Declines unsupported queries immediately; fails closed if LLM provider is unconfigured.
 */
export async function askStudyCopilot(
  actor: ActorContext,
  question: string
): Promise<CopilotResponse> {
  await assertPermission(actor, "copilot:ask", { ownerId: actor.id });

  const embeddedCountRows = await db.$queryRaw<Array<{ count: bigint }>>`
    SELECT COUNT(*)::bigint AS count
    FROM "MaterialChunk" mc
    JOIN "TrainingMaterial" tm ON tm."id" = mc."materialId"
    WHERE tm."status" = 'APPROVED' AND mc."embedding" IS NOT NULL
  `;
  const hasEmbeddedChunks = (embeddedCountRows[0]?.count ?? BigInt(0)) > BigInt(0);

  let ranked: RankedChunk[] = [];
  let retrievalMode: RetrievalMode = "none";

  if (hasEmbeddedChunks) {
    const adapter = resolveLLMAdapter();
    const [queryVector] = await adapter.embed([question]);
    if (!queryVector) {
      throw new Error("Failed to compute query embedding vector.");
    }
    const literal = formatPgVectorLiteral(queryVector, 768);
    const rows = await db.$queryRaw<PgVectorRow[]>`
      SELECT
        mc."id",
        mc."materialId",
        tm."title" AS "materialTitle",
        tm."fileName",
        c."code" AS "competencyCode",
        mc."content",
        mc."pageNumber",
        mc."slideNumber",
        mc."timestampRange",
        mc."chunkIndex",
        (1 - (mc."embedding" <=> ${literal}::vector))::float8 AS "similarity"
      FROM "MaterialChunk" mc
      JOIN "TrainingMaterial" tm ON tm."id" = mc."materialId"
      JOIN "Competency" c ON c."id" = tm."competencyId"
      WHERE tm."status" = 'APPROVED'
        AND mc."embedding" IS NOT NULL
      ORDER BY mc."embedding" <=> ${literal}::vector ASC
      LIMIT 4
    `;

    ranked = rows
      .filter((r) => r.similarity >= PGVECTOR_MIN_SIMILARITY)
      .map((r) => ({
        id: r.id,
        materialId: r.materialId,
        materialTitle: r.materialTitle,
        fileName: r.fileName,
        competencyCode: r.competencyCode,
        content: r.content,
        pageNumber: r.pageNumber,
        slideNumber: r.slideNumber,
        timestampRange: r.timestampRange,
        chunkIndex: r.chunkIndex,
        relevanceScore: Number(r.similarity.toFixed(2)),
        citationLabel: labelForRow(r),
      }));
    retrievalMode = "pgvector";
  } else {
    const approvedChunks = await db.materialChunk.findMany({
      where: {
        material: {
          status: "APPROVED",
        },
      },
      include: {
        material: {
          select: {
            title: true,
            fileName: true,
            competency: { select: { code: true } },
          },
        },
      },
      take: 200,
    });

    ranked = rankApprovedChunks(
      question,
      approvedChunks.map((c) => ({
        id: c.id,
        materialId: c.materialId,
        materialTitle: c.material.title,
        fileName: c.material.fileName,
        competencyCode: c.material.competency.code,
        content: c.content,
        pageNumber: c.pageNumber,
        slideNumber: c.slideNumber,
        timestampRange: c.timestampRange,
        chunkIndex: c.chunkIndex,
      })),
      4
    );
    retrievalMode = ranked.length > 0 ? "lexical_unembedded" : "none";
  }

  if (ranked.length === 0) {
    return {
      supported: false,
      answer:
        "I cannot answer this from the currently approved MoSPI/NSSTA training materials. No matching approved provenance chunks were found.",
      provider: null,
      retrievalMode: hasEmbeddedChunks ? "pgvector" : "none",
      citations: [],
    };
  }

  const adapter = resolveLLMAdapter();
  const contextBlock = ranked
    .map(
      (c) =>
        `[chunkId=${c.id}] (${c.citationLabel} · ${c.competencyCode})\n${c.content}`
    )
    .join("\n\n");

  const structured = await adapter.generateStructured({
    systemPrompt:
      "You are the SankhyaKarm Study Copilot. Answer strictly using ONLY the provided approved MoSPI training excerpts. Cite every supporting chunkId in `citedChunkIds`. If the excerpts do not support an answer, set `supported: false` and politely refuse without inventing external facts.",
    userPrompt: `QUESTION: ${question}\n\nAPPROVED EXCERPTS:\n${contextBlock}`,
    schema: copilotStructuredAnswerSchema,
    temperature: 0.1,
  });

  const allowedIds = new Set(structured.citedChunkIds);
  const cited = ranked.filter((c) => allowedIds.has(c.id));

  return {
    supported: structured.supported && cited.length > 0,
    answer: structured.answer,
    provider: adapter.provider,
    retrievalMode,
    citations: (cited.length > 0 ? cited : ranked).map((c) => ({
      chunkId: c.id,
      citationLabel: c.citationLabel,
      competencyCode: c.competencyCode,
      excerpt: c.content,
      relevanceScore: c.relevanceScore,
    })),
  };
}
