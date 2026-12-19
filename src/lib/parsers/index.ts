import { parseOffice } from "officeparser";
import type { ProvenanceChunk, SupportedSourceType } from "./types";

const TARGET_CHUNK_CHARS = 700;
const MAX_CHUNK_CHARS = 850;

export class DocumentParseError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DocumentParseError";
  }
}

function estimateTokens(text: string): number {
  return Math.max(1, Math.ceil(text.length / 4));
}

/**
 * Deterministically splits an oversized block (> TARGET_CHUNK_CHARS) on sentence
 * or word boundaries so no single chunk ever exceeds MAX_CHUNK_CHARS (except an
 * unbroken token longer than MAX_CHUNK_CHARS).
 */
function splitOversizedText(text: string): string[] {
  if (text.length <= MAX_CHUNK_CHARS) return [text];

  const sentences = text.split(/(?<=[.!?])\s+/).filter((s) => s.length > 0);
  const pieces: string[] = [];
  let current = "";

  const pushWordSplit = (longSegment: string) => {
    const words = longSegment.split(/\s+/).filter((w) => w.length > 0);
    let line = "";
    for (const word of words) {
      if (line.length > 0 && line.length + word.length + 1 > MAX_CHUNK_CHARS) {
        pieces.push(line);
        line = "";
      }
      if (word.length > MAX_CHUNK_CHARS) {
        if (line.length > 0) {
          pieces.push(line);
          line = "";
        }
        for (let i = 0; i < word.length; i += MAX_CHUNK_CHARS) {
          pieces.push(word.slice(i, i + MAX_CHUNK_CHARS));
        }
      } else {
        line = line.length > 0 ? `${line} ${word}` : word;
      }
    }
    if (line.length > 0) pieces.push(line);
  };

  for (const sentence of sentences) {
    if (sentence.length > MAX_CHUNK_CHARS) {
      if (current.length > 0) {
        pieces.push(current);
        current = "";
      }
      pushWordSplit(sentence);
      continue;
    }

    if (current.length > 0 && current.length + sentence.length + 1 > TARGET_CHUNK_CHARS) {
      pieces.push(current);
      current = sentence;
    } else {
      current = current.length > 0 ? `${current} ${sentence}` : sentence;
    }
  }
  if (current.length > 0) pieces.push(current);

  return pieces;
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
    .filter((p) => p.length > 0)
    .flatMap((p) => splitOversizedText(p));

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

function getFileExtension(fileName: string): string {
  const idx = fileName.lastIndexOf(".");
  return idx >= 0 ? fileName.slice(idx).toLowerCase() : "";
}

/**
 * Real binary document parser supporting PDF, DOCX, PPTX (via officeparser)
 * and UTF-8 TXT/VTT transcripts. Enforces strict extension-to-sourceType matching
 * and fails explicitly with DocumentParseError on corruption or mismatch.
 */
export async function parseDocumentBuffer(
  buffer: Buffer,
  fileName: string,
  sourceType: SupportedSourceType
): Promise<ProvenanceChunk[]> {
  if (buffer.byteLength === 0) {
    throw new DocumentParseError(`Uploaded file "${fileName}" is empty.`);
  }

  const ext = getFileExtension(fileName);
  const binaryExtMap: Record<Exclude<SupportedSourceType, "TRANSCRIPT">, string> = {
    PDF: ".pdf",
    DOCX: ".docx",
    PPTX: ".pptx",
  };

  let extractedText = "";
  if (sourceType === "TRANSCRIPT") {
    if (ext !== ".txt" && ext !== ".vtt") {
      throw new DocumentParseError(
        `Extension mismatch: "${fileName}" cannot be parsed as TRANSCRIPT. Upload .txt or .vtt.`
      );
    }
    extractedText = buffer.toString("utf8");
  } else {
    const expectedExt = binaryExtMap[sourceType];
    if (ext !== expectedExt) {
      throw new DocumentParseError(
        `Extension mismatch: expected "${expectedExt}" for sourceType ${sourceType}, received "${fileName}".`
      );
    }
    try {
      const raw = await parseOffice(buffer);
      extractedText = extractTextFromOfficeResult(raw);
    } catch (error) {
      throw new DocumentParseError(
        `Failed to parse ${sourceType} file "${fileName}": ${
          error instanceof Error ? error.message : "Corrupted or unreadable document."
        }`
      );
    }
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
