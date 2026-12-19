import { z } from "zod";

export interface RetrievableChunk {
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
}

export interface RankedChunk extends RetrievableChunk {
  relevanceScore: number;
  citationLabel: string;
}

const STOP_WORDS = new Set([
  "the", "and", "for", "that", "this", "with", "from", "what", "when", "where",
  "which", "how", "why", "are", "was", "were", "can", "into", "about", "does",
  "should", "have", "has", "been", "being", "than", "then", "also", "only",
]);

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, " ")
    .split(/\s+/)
    .filter((token) => token.length >= 3 && !STOP_WORDS.has(token));
}

function buildCitationLabel(chunk: RetrievableChunk): string {
  if (chunk.timestampRange) return `${chunk.fileName} [${chunk.timestampRange}]`;
  if (chunk.slideNumber !== null) return `${chunk.fileName}, Slide ${chunk.slideNumber}`;
  if (chunk.pageNumber !== null) return `${chunk.fileName}, Page ${chunk.pageNumber}`;
  return `${chunk.fileName}, Chunk ${chunk.chunkIndex + 1}`;
}

/**
 * Pure lexical relevance ranker over APPROVED chunks (deterministic fallback when
 * vector embeddings are not yet populated for a chunk).
 */
export function rankApprovedChunks(
  query: string,
  chunks: readonly RetrievableChunk[],
  topK = 4
): RankedChunk[] {
  const queryTokens = Array.from(new Set(tokenize(query)));
  if (queryTokens.length === 0) return [];

  const ranked: RankedChunk[] = [];
  for (const chunk of chunks) {
    const contentTokens = new Set(tokenize(`${chunk.materialTitle} ${chunk.competencyCode} ${chunk.content}`));
    let hits = 0;
    for (const token of queryTokens) {
      if (contentTokens.has(token)) hits += 1;
    }
    if (hits > 0) {
      ranked.push({
        ...chunk,
        relevanceScore: Number((hits / queryTokens.length).toFixed(2)),
        citationLabel: buildCitationLabel(chunk),
      });
    }
  }

  ranked.sort((a, b) => b.relevanceScore - a.relevanceScore || a.chunkIndex - b.chunkIndex);
  return ranked.slice(0, topK);
}

export const copilotAskSchema = z.object({
  question: z.string().trim().min(5).max(500),
});

export const copilotStructuredAnswerSchema = z.object({
  supported: z.boolean(),
  answer: z.string().min(5).max(2000),
  citedChunkIds: z.array(z.string()),
});

export type CopilotStructuredAnswer = z.infer<typeof copilotStructuredAnswerSchema>;
