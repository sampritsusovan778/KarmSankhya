export type SupportedSourceType = "PDF" | "DOCX" | "PPTX" | "TRANSCRIPT";

export interface ProvenanceChunk {
  chunkIndex: number;
  content: string;
  sourceType: SupportedSourceType;
  pageNumber?: number;
  slideNumber?: number;
  timestampRange?: string;
  tokenEstimate: number;
}

export interface DocumentParser {
  readonly supportedTypes: readonly SupportedSourceType[];
  parse(buffer: Buffer, fileName: string, sourceType: SupportedSourceType): Promise<ProvenanceChunk[]>;
}
