import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const COURSES = [
  {
    externalId: "IGOT-DGOV-101",
    source: "IGOT_KARMAYOGI" as const,
    titleEn: "DPDP Act & Statistical Disclosure Control Essentials",
    titleHi: "डीपीडीपी अधिनियम और सांख्यिकीय प्रकटीकरण नियंत्रण",
    provider: "Karmayogi Bharat / DIID",
    description: "Self-paced foundation on PII safeguards, cell suppression, and ethical microdata release.",
    durationHours: 3,
    difficultyLevel: 2,
    prerequisiteCodes: [],
    deliveryFormat: "SELF_PACED",
    mappings: [{ code: "DGOV-101", grantsLevel: 3, tag: "SUNBIRD:PRIVACY-SDC" }],
  },
  {
    externalId: "IGOT-TECH-101",
    source: "IGOT_KARMAYOGI" as const,
    titleEn: "Python & R Foundations for Official Tabulation",
    titleHi: "आधिकारिक सारणीयन के लिए Python एवं R आधार",
    provider: "Karmayogi Bharat / NSSTA",
    description: "Hands-on scripting fundamentals for cleaning, validating, and summarizing survey CSV microdata.",
    durationHours: 4,
    difficultyLevel: 2,
    prerequisiteCodes: [],
    deliveryFormat: "SELF_PACED",
    mappings: [{ code: "TECH-101", grantsLevel: 2, tag: "SUNBIRD:STAT-PROG-L2" }],
  },
  {
    externalId: "NSSTA-TECH-201",
    source: "NSSTA_TPAC" as const,
    titleEn: "Applied Survey Pipeline Automation in R & Python",
    titleHi: "R एवं Python में सर्वेक्षण पाइपलाइन स्वचालन",
    provider: "NSSTA Greater Noida",
    description: "Instructor-led TPAC workshop building reproducible, weighted estimation pipelines.",
    durationHours: 6,
    difficultyLevel: 3,
    prerequisiteCodes: ["IGOT-TECH-101"],
    deliveryFormat: "SCHEDULED_BATCH",
    mappings: [{ code: "TECH-101", grantsLevel: 3, tag: "TPAC:STAT-PROG-L3" }],
    batch: {
      batchCode: "TPAC-2027-Q1-PYR",
      location: "NSSTA Campus, Greater Noida",
      startDate: "2027-01-18T09:00:00.000Z",
      endDate: "2027-01-22T17:00:00.000Z",
      seatCapacity: 35,
      seatsBooked: 24,
    },
  },
  {
    externalId: "IGOT-SQL-201",
    source: "IGOT_KARMAYOGI" as const,
    titleEn: "SQL & Relational Warehousing for Statistical Divisions",
    titleHi: "सांख्यिकीय प्रभागों के लिए SQL एवं डेटा वेयरहाउसिंग",
    provider: "Karmayogi Bharat / DIID",
    description: "Design normalized schemas, indexed ledger queries, and metadata lineage views.",
    durationHours: 5,
    difficultyLevel: 3,
    prerequisiteCodes: [],
    deliveryFormat: "SELF_PACED",
    mappings: [{ code: "TECH-201", grantsLevel: 3, tag: "SUNBIRD:SQL-ENG" }],
  },
  {
    externalId: "IGOT-SDMX-201",
    source: "IGOT_KARMAYOGI" as const,
    titleEn: "Open Data Standards & SDMX Implementation",
    titleHi: "ओपन डेटा मानक और SDMX कार्यान्वयन",
    provider: "Karmayogi Bharat / DIID",
    description: "Machine-readable official statistics exchange using SDMX DSDs and DDI metadata.",
    durationHours: 4,
    difficultyLevel: 3,
    prerequisiteCodes: ["IGOT-DGOV-101"],
    deliveryFormat: "SELF_PACED",
    mappings: [{ code: "DGOV-201", grantsLevel: 3, tag: "SUNBIRD:SDMX-DDI" }],
  },
  {
    externalId: "NSSTA-STAT-101",
    source: "NSSTA_TPAC" as const,
    titleEn: "Multi-Stage Sampling Design & Non-Response Weighting",
    titleHi: "बहु-चरणीय प्रतिचयन अभिकल्प एवं भार समायोजन",
    provider: "NSSTA Greater Noida",
    description: "TPAC classroom programme covering PLFS/HCES stratification, multipliers, and RSE computation.",
    durationHours: 8,
    difficultyLevel: 3,
    prerequisiteCodes: [],
    deliveryFormat: "SCHEDULED_BATCH",
    mappings: [{ code: "STAT-101", grantsLevel: 4, tag: "TPAC:SAMPLING-ADV" }],
    batch: {
      batchCode: "TPAC-2027-Q1-SMP",
      location: "NSSTA Campus, Greater Noida",
      startDate: "2027-02-08T09:00:00.000Z",
      endDate: "2027-02-12T17:00:00.000Z",
      seatCapacity: 40,
      seatsBooked: 29,
    },
  },
  {
    externalId: "NSSTA-BEHV-201",
    source: "NSSTA_TPAC" as const,
    titleEn: "Leadership for Official Statistical Modernization",
    titleHi: "आधिकारिक सांख्यिकीय आधुनिकीकरण हेतु नेतृत्व",
    provider: "NSSTA Greater Noida",
    description: "Mid-career programme on cross-division governance, release calendars, and mentoring.",
    durationHours: 6,
    difficultyLevel: 4,
    prerequisiteCodes: [],
    deliveryFormat: "SCHEDULED_BATCH",
    mappings: [{ code: "BEHV-201", grantsLevel: 4, tag: "TPAC:LEADERSHIP" }],
    batch: {
      batchCode: "TPAC-2027-Q2-LDR",
      location: "Hybrid (NSSTA + Live Virtual)",
      startDate: "2027-04-05T09:30:00.000Z",
      endDate: "2027-04-09T17:00:00.000Z",
      seatCapacity: 30,
      seatsBooked: 18,
    },
  },
];

async function main() {
  const comps = await prisma.competency.findMany({ select: { id: true, code: true } });
  const compByCode = new Map(comps.map((c) => [c.code, c.id]));

  for (const c of COURSES) {
    const saved = await prisma.catalogItem.upsert({
      where: { externalId: c.externalId },
      update: {
        titleEn: c.titleEn,
        titleHi: c.titleHi,
        provider: c.provider,
        description: c.description,
        durationHours: c.durationHours,
        difficultyLevel: c.difficultyLevel,
        prerequisiteCodes: c.prerequisiteCodes,
        deliveryFormat: c.deliveryFormat,
      },
      create: {
        externalId: c.externalId,
        source: c.source,
        titleEn: c.titleEn,
        titleHi: c.titleHi,
        provider: c.provider,
        description: c.description,
        durationHours: c.durationHours,
        difficultyLevel: c.difficultyLevel,
        prerequisiteCodes: c.prerequisiteCodes,
        deliveryFormat: c.deliveryFormat,
      },
    });

    for (const m of c.mappings) {
      const competencyId = compByCode.get(m.code);
      if (!competencyId) continue;
      await prisma.catalogCompetencyMap.upsert({
        where: {
          catalogItemId_competencyId: { catalogItemId: saved.id, competencyId },
        },
        update: { grantsLevel: m.grantsLevel, taxonomyTag: m.tag },
        create: {
          catalogItemId: saved.id,
          competencyId,
          grantsLevel: m.grantsLevel,
          taxonomyTag: m.tag,
        },
      });
    }

    if ("batch" in c && c.batch) {
      await prisma.trainingBatch.upsert({
        where: { batchCode: c.batch.batchCode },
        update: {
          location: c.batch.location,
          startDate: new Date(c.batch.startDate),
          endDate: new Date(c.batch.endDate),
          seatCapacity: c.batch.seatCapacity,
          seatsBooked: c.batch.seatsBooked,
        },
        create: {
          catalogItemId: saved.id,
          batchCode: c.batch.batchCode,
          location: c.batch.location,
          startDate: new Date(c.batch.startDate),
          endDate: new Date(c.batch.endDate),
          seatCapacity: c.batch.seatCapacity,
          seatsBooked: c.batch.seatsBooked,
        },
      });
    }
  }

  console.log(`Seeded ${COURSES.length} unified iGOT/TPAC catalog items and scheduled batches.`);
}

main()
  .catch((err) => {
    console.error("Catalog seed failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
