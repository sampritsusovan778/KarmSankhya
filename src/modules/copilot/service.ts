import { db } from "@/lib/db";
import { resolveLLMAdapter } from "@/lib/adapters/llm";
import { assertPermission, type ActorContext } from "@/modules/identity";
import {
  copilotStructuredAnswerSchema,
  rankApprovedChunks,
  type RankedChunk,
} from "./domain";

export interface CopilotResponse {
  supported: boolean;
  answer: string;
  provider: string | null;
  citations: Array<{
    chunkId: string;
    citationLabel: string;
    competencyCode: string;
    excerpt: string;
    relevanceScore: number;
  }>;
}

/**
 * Scoped RAG Study Copilot:
 * - Queries ONLY chunks belonging to `status: "APPROVED"` training materials.
 * - Declines unsupported queries immediately when no approved chunk matches.
 * - Calls LLM ONLY via `src/lib/adapters/llm.ts` (fails closed if unconfigured).
 */
export async function askStudyCopilot(
  actor: ActorContext,
  question: string
): Promise<CopilotResponse> {
  await assertPermission(actor, "copilot:ask", { ownerId: actor.id });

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

  const ranked: RankedChunk[] = rankApprovedChunks(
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

  if (ranked.length === 0) {
    return {
      supported: false,
      answer:
        "I cannot answer this from the currently approved MoSPI/NSSTA training materials. No matching approved provenance chunks were found.",
      provider: null,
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
    citations: (cited.length > 0 ? cited : ranked).map((c) => ({
      chunkId: c.id,
      citationLabel: c.citationLabel,
      competencyCode: c.competencyCode,
      excerpt: c.content,
      relevanceScore: c.relevanceScore,
    })),
  };
}
