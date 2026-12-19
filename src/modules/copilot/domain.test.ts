import { describe, expect, it } from "vitest";
import { rankApprovedChunks, type RetrievableChunk } from "./domain";

const chunks: RetrievableChunk[] = [
  {
    id: "c1",
    materialId: "m1",
    materialTitle: "Disclosure Control Handbook",
    fileName: "sdc.pdf",
    competencyCode: "DGOV-101",
    content: "Primary cell suppression and secondary suppression protect tabulated counts.",
    pageNumber: 4,
    slideNumber: null,
    timestampRange: null,
    chunkIndex: 0,
  },
  {
    id: "c2",
    materialId: "m1",
    materialTitle: "Disclosure Control Handbook",
    fileName: "sdc.pdf",
    competencyCode: "DGOV-101",
    content: "Strip direct identifiers such as Aadhaar before analytical processing.",
    pageNumber: 9,
    slideNumber: null,
    timestampRange: null,
    chunkIndex: 1,
  },
];

describe("copilot domain: rankApprovedChunks", () => {
  it("ranks matching approved chunks with provenance citations", () => {
    const ranked = rankApprovedChunks("primary secondary suppression", chunks);
    expect(ranked[0]?.id).toBe("c1");
    expect(ranked[0]?.citationLabel).toBe("sdc.pdf, Page 4");
  });

  it("returns empty array when no approved chunk matches", () => {
    expect(rankApprovedChunks("quantum blockchain rocket", chunks)).toEqual([]);
  });
});
