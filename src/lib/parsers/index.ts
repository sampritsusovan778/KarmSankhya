import { parseOffice } from "officeparser";
import type { ProvenanceChunk, SupportedSourceType } from "./types";

const TARGET_CHUNK_CHARS = 700;

export class DocumentParseError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DocumentParseError";
  }
}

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
 * Supports `[MM:SS]` timestamp markers for transcripts and page/slide indices.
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

function extractTextFromOfficeResult(result: unknown): string {
  if (typeof result === "string") return result;
  if (result !== null && typeof result === "object" && "toText" in result) {
    const toTextFn = result.toText;
    if (typeof toTextFn === "function") {
      const text = toTextFn.call(result);
      if (typeof text === "string") return text;
    }
  }
  return "";
}

/**
 * Real binary document parser supporting PDF, DOCX, PPTX (via officeparser)
 * and UTF-8 TXT/VTT transcripts. Fails explicitly on unsupported formats or empty text.
 */
export async function parseDocumentBuffer(
  buffer: Buffer,
  fileName: string,
  sourceType: SupportedSourceType
): Promise<ProvenanceChunk[]> {
  if (buffer.byteLength === 0) {
    throw new DocumentParseError(`Uploaded file "${fileName}" is empty.`);
  }

  const lower = fileName.toLowerCase();
  const isTranscript =
    sourceType === "TRANSCRIPT" || lower.endsWith(".txt") || lower.endsWith(".vtt");

  let extractedText = "";
  if (isTranscript) {
    extractedText = buffer.toString("utf8");
  } else if (lower.endsWith(".pdf") || lower.endsWith(".docx") || lower.endsWith(".pptx")) {
    const raw = await parseOffice(buffer);
    extractedText = extractTextFromOfficeResult(raw);
  } else {
    throw new DocumentParseError(
      `Unsupported file format for "${fileName}". Upload .pdf, .docx, .pptx, .txt, or .vtt.`
    );
  }

  if (extractedText.trim().length < 20) {
    throw new DocumentParseError(
      `No sufficient readable text could be extracted from "${fileName}".`
    );
  }

  const chunks = parseTextMaterial(extractedText, sourceType);
  if (chunks.length === 0) {
    throw new DocumentParseError(
      `Failed to segment extracted text from "${fileName}" into provenance chunks.`
    );
  }

  return chunks;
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
