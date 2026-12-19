import { describe, expect, it } from "vitest";
import { DocumentParseError, parseDocumentBuffer, parseTextMaterial } from "./index";

describe("parsers: provenance chunking & binary validation", () => {
  it("extracts timestamp ranges from transcript text", () => {
    const chunks = parseTextMaterial(
      "[00:05] Welcome to official survey sampling.\n\n[00:40] Stratification lowers sampling error across domains.",
      "TRANSCRIPT"
    );
    expect(chunks.length).toBeGreaterThanOrEqual(1);
    expect(chunks[0]?.timestampRange).toBe("00:05-00:40");
  });

  it("splits oversized single-paragraph blocks deterministically under 850 chars", () => {
    const longSentence =
      "Official statistical disclosure control requires careful suppression of low-count cells to safeguard respondent confidentiality. ";
    const oversized = longSentence.repeat(20); // > 2500 chars, no blank lines
    const chunks = parseTextMaterial(oversized, "PDF");

    expect(chunks.length).toBeGreaterThanOrEqual(3);
    for (const chunk of chunks) {
      expect(chunk.content.length).toBeLessThanOrEqual(850);
    }
  });

  it("rejects empty buffers and extension/sourceType mismatches explicitly", async () => {
    await expect(parseDocumentBuffer(Buffer.alloc(0), "empty.pdf", "PDF")).rejects.toThrow(
      DocumentParseError
    );
    await expect(
      parseDocumentBuffer(Buffer.from("%PDF-1.4 fake binary bytes"), "doc.pdf", "TRANSCRIPT")
    ).rejects.toThrow(DocumentParseError);
    await expect(
      parseDocumentBuffer(Buffer.from("plain text content long enough here"), "notes.txt", "PDF")
    ).rejects.toThrow(DocumentParseError);
  });

  it("wraps corrupt binary Office/PDF documents in DocumentParseError", async () => {
    const corruptPdf = Buffer.from("not-a-valid-pdf-binary-payload-1234567890");
    await expect(parseDocumentBuffer(corruptPdf, "broken.pdf", "PDF")).rejects.toThrow(
      DocumentParseError
    );
  });

  it("parses UTF-8 transcript buffers into provenance chunks", async () => {
    const text =
      "[00:00] Primary cell suppression protects small tabulated counts from re-identification.";
    const chunks = await parseDocumentBuffer(
      Buffer.from(text, "utf8"),
      "lecture.vtt",
      "TRANSCRIPT"
    );
    expect(chunks.length).toBe(1);
    expect(chunks[0]?.content).toContain("Primary cell suppression");
  });
});
