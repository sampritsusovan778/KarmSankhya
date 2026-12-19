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

  it("rejects empty buffers and unsupported formats explicitly", async () => {
    await expect(parseDocumentBuffer(Buffer.alloc(0), "empty.pdf", "PDF")).rejects.toThrow(
      DocumentParseError
    );
    await expect(
      parseDocumentBuffer(Buffer.from("hello world long enough text"), "file.exe", "PDF")
    ).rejects.toThrow(DocumentParseError);
  });

  it("parses UTF-8 transcript buffers into provenance chunks", async () => {
    const text =
      "[00:00] Primary cell suppression protects small tabulated counts from re-identification.";
    const chunks = await parseDocumentBuffer(Buffer.from(text, "utf8"), "lecture.vtt", "TRANSCRIPT");
    expect(chunks.length).toBe(1);
    expect(chunks[0]?.content).toContain("Primary cell suppression");
  });
});
