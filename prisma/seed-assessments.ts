import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const existing = await prisma.trainingMaterial.count();
  if (existing > 0) {
    console.log(`Training materials already seeded (${existing} rows).`);
    return;
  }

  const trainer = await prisma.user.findUnique({
    where: { email: "meera.iyer@nssta.gov.in" },
  });
  const comp = await prisma.competency.findUnique({
    where: { code: "DGOV-101" },
  });
  if (!trainer || !comp) {
    throw new Error("Run base prisma/seed.ts before seed-assessments.ts");
  }

  const material = await prisma.trainingMaterial.create({
    data: {
      title: "MoSPI Handbook on Statistical Disclosure Control (DPDP Edition)",
      fileName: "mospi-sdc-handbook-2026.pdf",
      sourceType: "PDF",
      status: "APPROVED",
      competencyId: comp.id,
      divisionId: trainer.divisionId,
      uploadedById: trainer.id,
      chunkCount: 2,
      chunks: {
        create: [
          {
            chunkIndex: 0,
            pageNumber: 4,
            tokenEstimate: 78,
            content:
              "Primary cell suppression withholds sensitive tabulated values where the count of contributing units falls below the threshold k (typically 3 enterprises). Complementary secondary suppression must then be applied to prevent attackers from reconstructing suppressed cells using row and column marginals.",
          },
          {
            chunkIndex: 1,
            pageNumber: 9,
            tokenEstimate: 74,
            content:
              "Under data minimization and DPDP compliance principles, direct identifiers such as Aadhaar numbers, names, and full street addresses must be stripped before analytical processing. Quasi-identifiers should be generalized so every published equivalence class satisfies k-anonymity.",
          },
        ],
      },
    },
    include: { chunks: { orderBy: { chunkIndex: "asc" } } },
  });

  const c0 = material.chunks[0]!;
  const c1 = material.chunks[1]!;

  await prisma.questionBankItem.createMany({
    data: [
      {
        competencyId: comp.id,
        sourceChunkId: c0.id,
        stem: "Why is complementary secondary suppression required alongside primary cell suppression?",
        options: [
          "To prevent back-calculation of suppressed cells from row and column totals",
          "To reduce PDF storage size on public portals",
          "To replace all zeros with negative values",
          "To eliminate survey sampling weights",
        ],
        correctIndex: 0,
        explanations: [
          "Correct: marginal totals allow attackers to solve for a single suppressed cell unless secondary cells are also masked.",
          "Incorrect: suppression addresses disclosure risk, not file compression.",
          "Incorrect: negative values distort statistical aggregates.",
          "Incorrect: sampling weights are unrelated to disclosure control masking.",
        ],
        bloomsLevel: "UNDERSTAND",
        status: "ACTIVE",
        citationLabel: "mospi-sdc-handbook-2026.pdf, Page 4",
        verifiedById: trainer.id,
        reviewNote: "Approved for live competency assessments.",
      },
      {
        competencyId: comp.id,
        sourceChunkId: c1.id,
        stem: "Before analytical microdata processing under DPDP principles, what must happen to direct identifiers?",
        options: [
          "Publish them in an appendix",
          "Strip them from the analytical dataset",
          "Append them to public column headers",
          "Average them numerically",
        ],
        correctIndex: 1,
        explanations: [
          "Incorrect: publishing direct identifiers breaches confidentiality.",
          "Correct: direct identifiers must be stripped prior to analytical processing.",
          "Incorrect: column headers should never expose PII.",
          "Incorrect: identifiers cannot be meaningfully averaged.",
        ],
        bloomsLevel: "APPLY",
        status: "ACTIVE",
        citationLabel: "mospi-sdc-handbook-2026.pdf, Page 9",
        verifiedById: trainer.id,
        reviewNote: "Approved for live competency assessments.",
      },
      {
        competencyId: comp.id,
        sourceChunkId: c1.id,
        stem: "Which technique transforms quasi-identifiers so each equivalence class contains multiple indistinguishable records?",
        options: [
          "Generalization toward k-anonymity",
          "Exact duplicate deletion",
          "Random header renaming",
          "Increasing decimal precision",
        ],
        correctIndex: 0,
        explanations: [
          "Correct: generalizing quasi-identifiers groups records into equivalence classes satisfying k-anonymity.",
          "Incorrect: deleting duplicates removes real population observations.",
          "Incorrect: renaming headers does not reduce re-identification risk.",
          "Incorrect: higher precision increases uniqueness and disclosure risk.",
        ],
        bloomsLevel: "ANALYZE",
        status: "DRAFT",
        citationLabel: "mospi-sdc-handbook-2026.pdf, Page 9",
      },
    ],
  });

  console.log("Seeded 1 APPROVED training material, 2 provenance chunks, 2 ACTIVE MCQs, and 1 DRAFT MCQ.");
}

main()
  .catch((err) => {
    console.error("Assessment seed failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
