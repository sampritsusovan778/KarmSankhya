import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const ITEMS: Array<{
  code: string;
  targetLevel: number;
  blueprintTag: string;
  stem: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}> = [
  {
    code: "DGOV-101",
    targetLevel: 1,
    blueprintTag: "PII-BASICS",
    stem: "Which principle requires collecting only the minimum personal fields necessary for a stated statistical purpose?",
    options: ["Data maximization", "Data minimization", "Open replication", "Unbounded retention"],
    correctIndex: 1,
    explanation: "Data minimization limits collection strictly to attributes required for the authorized statistical objective.",
  },
  {
    code: "DGOV-101",
    targetLevel: 2,
    blueprintTag: "SDC-SUPPRESSION",
    stem: "When releasing a cross-tabulation containing a cell with only 2 responding enterprises, what is the standard disclosure control?",
    options: ["Publish exact total", "Apply primary cell suppression (and secondary as needed)", "Multiply the cell by 10", "Delete the entire survey"],
    correctIndex: 1,
    explanation: "Small-count cells risk re-identification; primary and complementary secondary suppression prevent back-calculation.",
  },
  {
    code: "DGOV-101",
    targetLevel: 3,
    blueprintTag: "K-ANONYMITY",
    stem: "What does a k-anonymity guarantee (with k = 5) ensure for quasi-identifiers in a microdata release?",
    options: [
      "Exactly 5 columns are encrypted",
      "Each equivalence class shares quasi-identifier values across at least 5 records",
      "Only 5% of rows contain missing values",
      "The dataset expires in 5 years",
    ],
    correctIndex: 1,
    explanation: "k-anonymity requires every combination of quasi-identifiers to appear in at least k indistinguishable records.",
  },
  {
    code: "TECH-101",
    targetLevel: 1,
    blueprintTag: "REPRODUCIBILITY",
    stem: "Which practice best ensures a statistical tabulation script produces identical outputs across runs?",
    options: ["Editing CSV cells manually", "Version-controlling scripts and setting random seeds", "Using screenshots for QA", "Hardcoding final totals"],
    correctIndex: 1,
    explanation: "Version control, pinned packages, and explicit random seeds enable full auditability and reproducibility.",
  },
  {
    code: "TECH-101",
    targetLevel: 2,
    blueprintTag: "MISSING-DATA",
    stem: "In Python (pandas) or R, why should missing numeric survey codes (e.g., 999) be recoded to NaN/NA before computing means?",
    options: [
      "They speed up disk writes",
      "Otherwise sentinel codes bias mean and variance estimates upward",
      "Databases forbid the integer 999",
      "Charts cannot render integers",
    ],
    correctIndex: 1,
    explanation: "Sentinel missing-value codes must be converted to explicit nulls so arithmetic aggregations exclude them accurately.",
  },
  {
    code: "TECH-101",
    targetLevel: 3,
    blueprintTag: "WEIGHTED-EST",
    stem: "When aggregating household survey microdata with inverse-probability multipliers, which estimator is unbiased?",
    options: ["Unweighted arithmetic mean", "Weighted mean using sampling multipliers", "Median of first 100 rows", "Mode of household ID"],
    correctIndex: 1,
    explanation: "Inverse-probability sampling weights adjust for unequal selection probabilities in complex multi-stage surveys.",
  },
  {
    code: "TECH-201",
    targetLevel: 1,
    blueprintTag: "SQL-FILTER",
    stem: "Which SQL clause filters grouped aggregate rows (e.g., divisions with more than 50 submissions)?",
    options: ["WHERE", "HAVING", "ORDER BY", "DISTINCT"],
    correctIndex: 1,
    explanation: "HAVING filters groups after GROUP BY aggregation, whereas WHERE filters individual rows before grouping.",
  },
  {
    code: "TECH-201",
    targetLevel: 2,
    blueprintTag: "SQL-JOIN",
    stem: "To list every official along with their latest evidence entry—even if they have zero entries—which join is required?",
    options: ["INNER JOIN", "LEFT JOIN", "CROSS JOIN", "SELF JOIN"],
    correctIndex: 1,
    explanation: "LEFT JOIN preserves all rows from the officials table while returning NULLs where no matching evidence exists.",
  },
  {
    code: "TECH-201",
    targetLevel: 3,
    blueprintTag: "SQL-INDEX",
    stem: "Adding a composite index on (userId, competencyId, observedAt) primarily improves what?",
    options: ["Disk encryption", "Filtered history lookup latency", "Automatic CSV parsing", "Password hashing speed"],
    correctIndex: 1,
    explanation: "A composite B-tree index matching the query predicates avoids full table scans during ledger lookups.",
  },
  {
    code: "STAT-101",
    targetLevel: 1,
    blueprintTag: "STRATIFICATION",
    stem: "Why do national household surveys stratify the frame before drawing samples?",
    options: ["To reduce variance and ensure representation of key domains", "To eliminate questionnaires", "To avoid using multipliers", "To guarantee zero non-response"],
    correctIndex: 0,
    explanation: "Stratification groups homogeneous units to lower sampling error and assure domain-level estimates.",
  },
  {
    code: "STAT-101",
    targetLevel: 2,
    blueprintTag: "RSE",
    stem: "What does a high Relative Standard Error (RSE) on a published estimate indicate?",
    options: ["Very high precision", "Greater sampling uncertainty requiring cautionary notation", "Zero sampling variance", "A guaranteed census count"],
    correctIndex: 1,
    explanation: "RSE expresses standard error as a proportion of the estimate; higher RSE signals lower precision.",
  },
  {
    code: "STAT-101",
    targetLevel: 3,
    blueprintTag: "NON-RESPONSE",
    stem: "How is unit non-response typically compensated in design-based survey estimation?",
    options: ["Duplicating the last row silently", "Weight adjustment within homogeneous weighting classes", "Ignoring the stratum entirely", "Publishing only urban samples"],
    correctIndex: 1,
    explanation: "Re-weighting within response homogeneity groups mitigates non-response bias while preserving total population sums.",
  },
  {
    code: "DGOV-201",
    targetLevel: 1,
    blueprintTag: "METADATA",
    stem: "What is the primary role of standardized metadata (such as DDI or SDMX) alongside statistical tables?",
    options: ["Increasing file size", "Ensuring machine-readability, definitions, and comparability", "Hiding units of measurement", "Replacing revision notes"],
    correctIndex: 1,
    explanation: "SDMX/DDI metadata encodes dimensions, code lists, and definitions so data can be exchanged and interpreted accurately.",
  },
  {
    code: "DGOV-201",
    targetLevel: 2,
    blueprintTag: "CODELIST",
    stem: "In SDMX, what ensures consistent representation of concepts like 'Urban/Rural' across ministries?",
    options: ["Free-text descriptions", "Shared code lists in a Data Structure Definition (DSD)", "Color-coded cells", "PDF footnotes only"],
    correctIndex: 1,
    explanation: "Shared DSD code lists enforce uniform coded values across automated statistical exchange pipelines.",
  },
  {
    code: "DGOV-201",
    targetLevel: 3,
    blueprintTag: "INTEROP",
    stem: "Why should open-data APIs version their schema contracts?",
    options: ["To break consumers intentionally", "To allow backward-compatible evolution for downstream systems", "To bypass authentication", "To remove timestamps"],
    correctIndex: 1,
    explanation: "Versioning preserves stability for existing integrations when introducing new dimensions or indicators.",
  },
];

async function main() {
  const existing = await prisma.diagnosticQuestion.count();
  if (existing >= ITEMS.length) {
    console.log(`Diagnostic questions already seeded (${existing} rows).`);
    return;
  }

  const comps = await prisma.competency.findMany({ select: { id: true, code: true } });
  const compByCode = new Map(comps.map((c) => [c.code, c.id]));

  let inserted = 0;
  for (const item of ITEMS) {
    const competencyId = compByCode.get(item.code);
    if (!competencyId) continue;

    const dup = await prisma.diagnosticQuestion.findFirst({
      where: { competencyId, blueprintTag: item.blueprintTag },
    });
    if (dup) continue;

    await prisma.diagnosticQuestion.create({
      data: {
        competencyId,
        targetLevel: item.targetLevel,
        blueprintTag: item.blueprintTag,
        stem: item.stem,
        options: item.options,
        correctIndex: item.correctIndex,
        explanation: item.explanation,
      },
    });
    inserted += 1;
  }

  console.log(`Seeded ${inserted} diagnostic questions.`);
}

main()
  .catch((err) => {
    console.error("Diagnostic seed failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
