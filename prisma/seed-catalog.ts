import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

interface SeedItem {
  externalId: string;
  source: "IGOT_KARMAYOGI" | "NSSTA_TPAC" | "OPEN_SOURCE" | "YOUTUBE_LECTURE";
  resourceType: "COURSE" | "TPAC_BATCH" | "LECTURE_VIDEO" | "STUDY_MATERIAL";
  resourceUrl?: string;
  youtubeVideoId?: string;
  titleEn: string;
  titleHi: string;
  provider: string;
  description: string;
  durationHours: number;
  difficultyLevel: number;
  prerequisiteCodes: string[];
  deliveryFormat: string;
  mappings: Array<{ code: string; grantsLevel: number; tag: string }>;
  batch?: {
    batchCode: string;
    location: string;
    startDate: string;
    endDate: string;
    seatCapacity: number;
    seatsBooked: number;
  };
}

const ITEMS: SeedItem[] = [
  // ---- iGOT Karmayogi Courses ----
  {
    externalId: "IGOT-DGOV-101",
    source: "IGOT_KARMAYOGI",
    resourceType: "COURSE",
    resourceUrl: "https://igotkarmayogi.gov.in/",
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
    source: "IGOT_KARMAYOGI",
    resourceType: "COURSE",
    resourceUrl: "https://igotkarmayogi.gov.in/",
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
    externalId: "IGOT-SQL-201",
    source: "IGOT_KARMAYOGI",
    resourceType: "COURSE",
    resourceUrl: "https://igotkarmayogi.gov.in/",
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
    source: "IGOT_KARMAYOGI",
    resourceType: "COURSE",
    resourceUrl: "https://igotkarmayogi.gov.in/",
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
  // ---- NSSTA TPAC Scheduled Batches ----
  {
    externalId: "NSSTA-TECH-201",
    source: "NSSTA_TPAC",
    resourceType: "TPAC_BATCH",
    resourceUrl: "https://www.nssta.gov.in/",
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
    externalId: "NSSTA-STAT-101",
    source: "NSSTA_TPAC",
    resourceType: "TPAC_BATCH",
    resourceUrl: "https://www.nssta.gov.in/",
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
    source: "NSSTA_TPAC",
    resourceType: "TPAC_BATCH",
    resourceUrl: "https://www.nssta.gov.in/",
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
  // ---- Open-Source Official Manuals & Study Materials ----
  {
    externalId: "OSS-STAT-101",
    source: "OPEN_SOURCE",
    resourceType: "STUDY_MATERIAL",
    resourceUrl: "https://www.openintro.org/book/os/",
    titleEn: "OpenIntro Statistics (Open-Access Textbook)",
    titleHi: "OpenIntro सांख्यिकी (खुली पाठ्यपुस्तक)",
    provider: "OpenIntro Project",
    description: "Free textbook covering probability, sampling distributions, inference, and regression.",
    durationHours: 4,
    difficultyLevel: 2,
    prerequisiteCodes: [],
    deliveryFormat: "OPEN_MANUAL",
    mappings: [{ code: "STAT-101", grantsLevel: 2, tag: "OSS:OPENINTRO" }],
  },
  {
    externalId: "OSS-STAT-201",
    source: "OPEN_SOURCE",
    resourceType: "STUDY_MATERIAL",
    resourceUrl: "https://unstats.un.org/unsd/nationalaccount/docs/sna2008.pdf",
    titleEn: "UNSD System of National Accounts (SNA 2008 Handbook)",
    titleHi: "UNSD राष्ट्रीय लेखा प्रणाली (SNA 2008 पुस्तिका)",
    provider: "United Nations Statistics Division",
    description: "Official international reference manual for GDP, GVA, and supply-use tables.",
    durationHours: 6,
    difficultyLevel: 4,
    prerequisiteCodes: [],
    deliveryFormat: "OPEN_MANUAL",
    mappings: [{ code: "STAT-201", grantsLevel: 3, tag: "UNSD:SNA2008" }],
  },
  {
    externalId: "OSS-TECH-101",
    source: "OPEN_SOURCE",
    resourceType: "STUDY_MATERIAL",
    resourceUrl: "https://r4ds.hadley.nz/",
    titleEn: "R for Data Science (2e — Free Online Edition)",
    titleHi: "डेटा विज्ञान के लिए R (दूसरा संस्करण)",
    provider: "Hadley Wickham / Posit",
    description: "Practical guide to reproducible data wrangling, visualization, and tidy pipelines in R.",
    durationHours: 5,
    difficultyLevel: 3,
    prerequisiteCodes: [],
    deliveryFormat: "OPEN_MANUAL",
    mappings: [{ code: "TECH-101", grantsLevel: 3, tag: "OSS:R4DS" }],
  },
  {
    externalId: "OSS-TECH-201",
    source: "OPEN_SOURCE",
    resourceType: "STUDY_MATERIAL",
    resourceUrl: "https://www.postgresql.org/docs/current/tutorial.html",
    titleEn: "PostgreSQL Official Tutorial & Indexing Guide",
    titleHi: "PostgreSQL आधिकारिक ट्यूटोरियल और इंडेक्सिंग गाइड",
    provider: "PostgreSQL Global Development Group",
    description: "Official documentation for SQL querying, joins, constraints, and analytical indexing.",
    durationHours: 3,
    difficultyLevel: 2,
    prerequisiteCodes: [],
    deliveryFormat: "OPEN_MANUAL",
    mappings: [{ code: "TECH-201", grantsLevel: 2, tag: "OSS:PGDOCS" }],
  },
  {
    externalId: "OSS-DGOV-101",
    source: "OPEN_SOURCE",
    resourceType: "STUDY_MATERIAL",
    resourceUrl: "https://www.mospi.gov.in/",
    titleEn: "MoSPI Official Publications & Microdata Governance Portal",
    titleHi: "MoSPI आधिकारिक प्रकाशन एवं माइक्रोडेटा शासन पोर्टल",
    provider: "MoSPI, Government of India",
    description: "Official ministry guidelines, statistical manuals, and data dissemination policies.",
    durationHours: 2,
    difficultyLevel: 2,
    prerequisiteCodes: [],
    deliveryFormat: "OPEN_MANUAL",
    mappings: [{ code: "DGOV-101", grantsLevel: 2, tag: "MOSPI:PORTAL" }],
  },
  {
    externalId: "OSS-DGOV-201",
    source: "OPEN_SOURCE",
    resourceType: "STUDY_MATERIAL",
    resourceUrl: "https://sdmx.org/",
    titleEn: "SDMX Global Standard & Eurostat Training InfoSpace",
    titleHi: "SDMX वैश्विक मानक एवं Eurostat प्रशिक्षण संसाधन",
    provider: "SDMX Sponsor Organizations",
    description: "Open standards, Data Structure Definitions (DSDs), and code lists for statistical exchange.",
    durationHours: 3,
    difficultyLevel: 3,
    prerequisiteCodes: [],
    deliveryFormat: "OPEN_MANUAL",
    mappings: [{ code: "DGOV-201", grantsLevel: 3, tag: "SDMX:GLOBAL" }],
  },
  // ---- Verified YouTube Lectures (IDs confirmed via search_web) ----
  {
    externalId: "YT-STAT-101",
    source: "YOUTUBE_LECTURE",
    resourceType: "LECTURE_VIDEO",
    youtubeVideoId: "hXsc5V1QaZ0",
    resourceUrl: "https://www.youtube.com/watch?v=hXsc5V1QaZ0",
    titleEn: "NPTEL: Stratified Random Sampling - I (IIT Kanpur)",
    titleHi: "NPTEL: स्तरीकृत यादृच्छिक प्रतिचयन - I (IIT कानपुर)",
    provider: "NPTEL / Prof. Shalabh (IIT Kanpur)",
    description: "University lecture explaining stratified sampling frames, allocation, and variance estimation.",
    durationHours: 1,
    difficultyLevel: 3,
    prerequisiteCodes: [],
    deliveryFormat: "VIDEO_LECTURE",
    mappings: [{ code: "STAT-101", grantsLevel: 2, tag: "YT:NPTEL-SAMPLING" }],
  },
  {
    externalId: "YT-STAT-201",
    source: "YOUTUBE_LECTURE",
    resourceType: "LECTURE_VIDEO",
    youtubeVideoId: "9G7ZWwlR_tQ",
    resourceUrl: "https://www.youtube.com/watch?v=9G7ZWwlR_tQ",
    titleEn: "Khan Academy: Value-Added Approach to Calculating GDP",
    titleHi: "खान अकादमी: सकल घरेलू उत्पाद की गणना का मूल्य-वर्धित दृष्टिकोण",
    provider: "Khan Academy",
    description: "Clear walkthrough of gross value added across intermediate production stages.",
    durationHours: 0.5,
    difficultyLevel: 2,
    prerequisiteCodes: [],
    deliveryFormat: "VIDEO_LECTURE",
    mappings: [{ code: "STAT-201", grantsLevel: 2, tag: "YT:KHAN-GDP" }],
  },
  {
    externalId: "YT-TECH-101",
    source: "YOUTUBE_LECTURE",
    resourceType: "LECTURE_VIDEO",
    youtubeVideoId: "rfscVS0vtbw",
    resourceUrl: "https://www.youtube.com/watch?v=rfscVS0vtbw",
    titleEn: "freeCodeCamp: Learn Python - Full Course for Beginners",
    titleHi: "freeCodeCamp: शुरुआती लोगों के लिए पूर्ण Python पाठ्यक्रम",
    provider: "freeCodeCamp.org",
    description: "Comprehensive Python fundamentals for statistical scripting and reproducible automation.",
    durationHours: 4,
    difficultyLevel: 2,
    prerequisiteCodes: [],
    deliveryFormat: "VIDEO_LECTURE",
    mappings: [{ code: "TECH-101", grantsLevel: 2, tag: "YT:FCC-PYTHON" }],
  },
  {
    externalId: "YT-TECH-201",
    source: "YOUTUBE_LECTURE",
    resourceType: "LECTURE_VIDEO",
    youtubeVideoId: "HXV3zeQKqGY",
    resourceUrl: "https://www.youtube.com/watch?v=HXV3zeQKqGY",
    titleEn: "freeCodeCamp: SQL Tutorial - Full Database Course",
    titleHi: "freeCodeCamp: SQL ट्यूटोरियल - पूर्ण डेटाबेस पाठ्यक्रम",
    provider: "freeCodeCamp.org",
    description: "Relational schemas, joins, aggregations, and analytical query patterns in SQL.",
    durationHours: 4,
    difficultyLevel: 2,
    prerequisiteCodes: [],
    deliveryFormat: "VIDEO_LECTURE",
    mappings: [{ code: "TECH-201", grantsLevel: 2, tag: "YT:FCC-SQL" }],
  },
  {
    externalId: "YT-DGOV-101",
    source: "YOUTUBE_LECTURE",
    resourceType: "LECTURE_VIDEO",
    youtubeVideoId: "4D6OO9zyAuc",
    resourceUrl: "https://www.youtube.com/watch?v=4D6OO9zyAuc",
    titleEn: "Computerphile: The Anonymisation Problem",
    titleHi: "Computerphile: अनामीकरण की समस्या और डेटा गोपनीयता",
    provider: "Computerphile (Prof. Derek McAuley)",
    description: "Explains re-identification risk and anonymization safeguards for public microdata releases.",
    durationHours: 0.5,
    difficultyLevel: 2,
    prerequisiteCodes: [],
    deliveryFormat: "VIDEO_LECTURE",
    mappings: [{ code: "DGOV-101", grantsLevel: 2, tag: "YT:PRIVACY" }],
  },
  {
    externalId: "YT-BEHV-101",
    source: "YOUTUBE_LECTURE",
    resourceType: "LECTURE_VIDEO",
    youtubeVideoId: "aUYSDEYdmzw",
    resourceUrl: "https://www.youtube.com/watch?v=aUYSDEYdmzw",
    titleEn: "TED: What It Takes to Be a Great Leader (Roselinde Torres)",
    titleHi: "TED: एक महान नेता बनने के लिए क्या आवश्यक है",
    provider: "TED",
    description: "Concise talk on strategic anticipation, stakeholder alignment, and leading change.",
    durationHours: 0.5,
    difficultyLevel: 3,
    prerequisiteCodes: [],
    deliveryFormat: "VIDEO_LECTURE",
    mappings: [{ code: "BEHV-101", grantsLevel: 2, tag: "YT:TED-LEADER" }],
  },
  {
    externalId: "YT-BEHV-201",
    source: "YOUTUBE_LECTURE",
    resourceType: "LECTURE_VIDEO",
    youtubeVideoId: "tZ7ySrDVqOs",
    resourceUrl: "https://www.youtube.com/watch?v=tZ7ySrDVqOs",
    titleEn: "TED: Great Leadership Is a Network, Not a Hierarchy",
    titleHi: "TED: महान नेतृत्व एक नेटवर्क है, पदानुक्रम नहीं",
    provider: "TED (Gitte Frederiksen)",
    description: "Cross-functional programme leadership and collaborative team coordination.",
    durationHours: 0.5,
    difficultyLevel: 3,
    prerequisiteCodes: [],
    deliveryFormat: "VIDEO_LECTURE",
    mappings: [{ code: "BEHV-201", grantsLevel: 2, tag: "YT:TED-NETWORK" }],
  },
];

async function main() {
  const comps = await prisma.competency.findMany({ select: { id: true, code: true } });
  const compByCode = new Map(comps.map((c) => [c.code, c.id]));

  for (const c of ITEMS) {
    const saved = await prisma.catalogItem.upsert({
      where: { externalId: c.externalId },
      update: {
        source: c.source,
        resourceType: c.resourceType,
        resourceUrl: c.resourceUrl ?? null,
        youtubeVideoId: c.youtubeVideoId ?? null,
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
        resourceType: c.resourceType,
        resourceUrl: c.resourceUrl ?? null,
        youtubeVideoId: c.youtubeVideoId ?? null,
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

    if (c.batch) {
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

  console.log(`Seeded ${ITEMS.length} unified Learning Library items (courses, TPAC, manuals, verified lectures).`);
}

main()
  .catch((err) => {
    console.error("Catalog seed failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
