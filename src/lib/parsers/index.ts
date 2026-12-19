import type { ProvenanceChunk, SupportedSourceType } from "./types";

const TARGET_CHUNK_CHARS = 700;

function estimateTokens(text: string): number {
  return Math.max(1, Math.ceil(text.length / 4));
}

function splitIntoParagraphChunks(
  rawText: string,
  sourceType: SupportedSourceType,
  metaBuilder: (chunkIndex: number) => Partial<ProvenanceChunk>
): ProvenanceChunk[] {
  const paragraphs = rawText
    .replace(/\r\n/g, "\n")
    .split(/\n{2,}/)
    .map((p) => p.replace(/\s+/g, " ").trim())
    .filter((p) => p.length > 0);

  const chunks: ProvenanceChunk[] = [];
  let buffer = "";

  const flush = () => {
    const trimmed = buffer.trim();
    if (!trimmed) return;
    const chunkIndex = chunks.length;
    chunks.push({
      chunkIndex,
      content: trimmed,
      sourceType,
      tokenEstimate: estimateTokens(trimmed),
      ...metaBuilder(chunkIndex),
    });
    buffer = "";
  };

  for (const para of paragraphs) {
    if (buffer.length > 0 && buffer.length + para.length + 1 > TARGET_CHUNK_CHARS) {
      flush();
    }
    buffer = buffer.length > 0 ? `${buffer} ${para}` : para;
  }
  flush();

  return chunks;
}

/**
 * Extracts provenance-tagged chunks from uploaded transcript/text content.
 * Supports `[MM:SS]` timestamp markers for transcripts and `---PAGE N---` / `---SLIDE N---` delimiters.
 */
export function parseTextMaterial(
  rawText: string,
  sourceType: SupportedSourceType
): ProvenanceChunk[] {
  if (sourceType === "TRANSCRIPT") {
    const timestampPattern = /\[(\d{2}:\d{2}(?::\d{2})?)\]/g;
    const matches = Array.from(rawText.matchAll(timestampPattern));
    return splitIntoParagraphChunks(rawText, sourceType, (idx) => {
      const start = matches[idx]?.[1];
      const end = matches[idx + 1]?.[1];
      return start ? { timestampRange: end ? `${start}-${end}` : start } : {};
    });
  }

  if (sourceType === "PPTX") {
    return splitIntoParagraphChunks(rawText, sourceType, (idx) => ({
      slideNumber: idx + 1,
    }));
  }

  return splitIntoParagraphChunks(rawText, sourceType, (idx) => ({
    pageNumber: idx + 1,
  }));
}

export function formatCitationLabel(
  fileName: string,
  chunk: Pick<ProvenanceChunk, "pageNumber" | "slideNumber" | "timestampRange" | "chunkIndex">
): string {
  if (chunk.timestampRange) return `${fileName} [${chunk.timestampRange}]`;
  if (chunk.slideNumber !== undefined) return `${fileName}, Slide ${chunk.slideNumber}`;
  if (chunk.pageNumber !== undefined) return `${fileName}, Page ${chunk.pageNumber}`;
  return `${fileName}, Chunk ${chunk.chunkIndex + 1}`;
}
