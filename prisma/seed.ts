import { PrismaClient, UserRole } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  const divisions = [
    {
      code: "DIID",
      nameEn: "Data Informatics and Innovation Division",
      nameHi: "डेटा सूचना विज्ञान एवं नवाचार प्रभाग",
      description: "Digital governance, data engineering, AI readiness, and modernization.",
    },
    {
      code: "NSSTA",
      nameEn: "National Statistical Systems Training Academy",
      nameHi: "राष्ट्रीय सांख्यिकी प्रणाली प्रशिक्षण अकादमी",
      description: "Official statistical capacity building, TPAC batches, and SME governance.",
    },
    {
      code: "NAD",
      nameEn: "National Accounts Division",
      nameHi: "राष्ट्रीय लेखा प्रभाग",
      description: "GDP compilation, supply-use tables, and macroeconomic indicators.",
    },
    {
      code: "SDRD",
      nameEn: "Survey Design and Research Division",
      nameHi: "सर्वेक्षण अभिकल्प और अनुसंधान प्रभाग",
      description: "Sampling methodology, questionnaire design, and PLFS/HCES surveys.",
    },
  ];

  const divisionMap = new Map<string, string>();
  for (const div of divisions) {
    const record = await prisma.division.upsert({
      where: { code: div.code },
      update: { nameEn: div.nameEn, nameHi: div.nameHi, description: div.description },
      create: div,
    });
    divisionMap.set(div.code, record.id);
  }

  const demoPasswordHash = await bcrypt.hash("Sankhya@2026", 10);

  const users = [
    {
      employeeCode: "MOSPI-OFF-001",
      email: "ananya.rao@mospi.gov.in",
      fullName: "Ananya Rao",
      fullNameHi: "अनन्या राव",
      designation: "Deputy Director",
      cadre: "ISS",
      role: UserRole.OFFICIAL,
      divisionCode: "NAD",
    },
    {
      employeeCode: "MOSPI-OFF-002",
      email: "rohan.kulkarni@mospi.gov.in",
      fullName: "Rohan Kulkarni",
      fullNameHi: "रोहन कुलकर्णी",
      designation: "Statistical Officer",
      cadre: "SSS",
      role: UserRole.OFFICIAL,
      divisionCode: "SDRD",
    },
    {
      employeeCode: "NSSTA-TRN-001",
      email: "meera.iyer@nssta.gov.in",
      fullName: "Dr. Meera Iyer",
      fullNameHi: "डॉ. मीरा अय्यर",
      designation: "Senior Faculty & SME",
      cadre: "ISS",
      role: UserRole.TRAINER,
      divisionCode: "NSSTA",
    },
    {
      employeeCode: "DIID-ADM-001",
      email: "vikram.sharma@diid.gov.in",
      fullName: "Vikram Sharma",
      fullNameHi: "विक्रम शर्मा",
      designation: "Director (DIID)",
      cadre: "ISS",
      role: UserRole.ADMIN,
      divisionCode: "DIID",
    },
  ];

  const userMap = new Map<string, string>();
  for (const user of users) {
    const divisionId = divisionMap.get(user.divisionCode);
    if (!divisionId) continue;

    const record = await prisma.user.upsert({
      where: { email: user.email },
      update: {
        fullName: user.fullName,
        fullNameHi: user.fullNameHi,
        designation: user.designation,
        cadre: user.cadre,
        role: user.role,
        divisionId,
      },
      create: {
        employeeCode: user.employeeCode,
        email: user.email,
        passwordHash: demoPasswordHash,
        fullName: user.fullName,
        fullNameHi: user.fullNameHi,
        designation: user.designation,
        cadre: user.cadre,
        role: user.role,
        divisionId,
      },
    });
    userMap.set(user.employeeCode, record.id);
  }

  const competencies = [
    {
      code: "STAT-101",
      domain: "STATISTICAL" as const,
      nameEn: "Survey Sampling & Estimation",
      nameHi: "सर्वेक्षण प्रतिचयन एवं आकलन",
      descriptionEn: "Design stratified multi-stage surveys, compute sampling weights, and quantify relative standard errors.",
      descriptionHi: "स्तरीकृत बहु-चरणीय सर्वेक्षणों की रूपरेखा, भार गणना और मानक त्रुटि का आकलन।",
      rubricL1: "Defines simple random and stratified sampling terms.",
      rubricL2: "Applies standard multiplier tables under supervision.",
      rubricL3: "Independently computes sampling weights and RSE for routine surveys.",
      rubricL4: "Designs multi-stage sampling frames and calibrates non-response adjustments.",
      rubricL5: "Leads national survey methodology revisions and peer-reviews official frameworks.",
      validityMonths: 24,
    },
    {
      code: "STAT-201",
      domain: "STATISTICAL" as const,
      nameEn: "National Accounts & GDP Compilation",
      nameHi: "राष्ट्रीय लेखा एवं सकल घरेलू उत्पाद संकलन",
      descriptionEn: "Compile GVA, supply-use tables, and constant-price macroeconomic aggregates aligned with SNA 2008.",
      descriptionHi: "SNA 2008 के अनुरूप GVA, आपूर्ति-उपयोग सारणी और स्थिर मूल्य समष्टियों का संकलन।",
      rubricL1: "Identifies core GDP production and expenditure components.",
      rubricL2: "Reconciles basic sectoral sheets and price deflators.",
      rubricL3: "Compiles quarterly/annual sectoral GVA estimates independently.",
      rubricL4: "Balances supply-use tables and conducts base-year revision checks.",
      rubricL5: "Directs SNA methodological transitions and represents India in international forums.",
      validityMonths: 24,
    },
    {
      code: "TECH-101",
      domain: "TECHNICAL" as const,
      nameEn: "Statistical Programming (R / Python)",
      nameHi: "सांख्यिकीय प्रोग्रामिंग (R / Python)",
      descriptionEn: "Write reproducible data-cleaning, estimation, and tabulation pipelines in R or Python.",
      descriptionHi: "R या Python में पुनरुत्पादनीय डेटा-क्लीनिंग, आकलन और सारणीयन पाइपलाइन का निर्माण।",
      rubricL1: "Reads CSV datasets and runs basic descriptive summaries.",
      rubricL2: "Performs filtering, joins, and routine charts using scripts.",
      rubricL3: "Builds modular, version-controlled tabulation and validation scripts.",
      rubricL4: "Optimizes large microdata pipelines and automates QA unit tests.",
      rubricL5: "Architects reusable statistical computing packages across divisions.",
      validityMonths: 18,
    },
    {
      code: "TECH-201",
      domain: "TECHNICAL" as const,
      nameEn: "SQL & Analytical Data Engineering",
      nameHi: "SQL एवं विश्लेषणात्मक डेटा इंजीनियरिंग",
      descriptionEn: "Query relational warehouses, design normalized schemas, and maintain metadata lineage.",
      descriptionHi: "रिलेशनल डेटा वेयरहाउस में क्वेरी, स्कीमा डिज़ाइन और मेटाडेटा वंशानुक्रम का रखरखाव।",
      rubricL1: "Writes basic SELECT and WHERE queries on single tables.",
      rubricL2: "Uses JOINs and GROUP BY aggregations for reporting extracts.",
      rubricL3: "Designs indexed tables, views, and repeatable ETL transformations.",
      rubricL4: "Tunes slow analytical queries and enforces data quality constraints.",
      rubricL5: "Establishes enterprise statistical data warehouse standards.",
      validityMonths: 18,
    },
    {
      code: "DGOV-101",
      domain: "DIGITAL_GOVERNANCE" as const,
      nameEn: "Data Privacy, Anonymization & Ethics",
      nameHi: "डेटा गोपनीयता, अनामीकरण एवं नैतिकता",
      descriptionEn: "Apply statistical disclosure control, DPDP compliance, and ethical microdata release safeguards.",
      descriptionHi: "सांख्यिकीय प्रकटीकरण नियंत्रण, DPDP अनुपालन और नैतिक माइक्रोडेटा सुरक्षा मानकों का अनुप्रयोग।",
      rubricL1: "Recognizes PII and basic confidentiality obligations.",
      rubricL2: "Applies standard suppression rules to tabulated outputs.",
      rubricL3: "Conducts disclosure-risk assessments prior to microdata release.",
      rubricL4: "Designs k-anonymity/differential privacy workflows for public APIs.",
      rubricL5: "Sets national data-ethics and release governance policy.",
      validityMonths: 12,
    },
    {
      code: "DGOV-201",
      domain: "DIGITAL_GOVERNANCE" as const,
      nameEn: "Open Data Standards & SDMX",
      nameHi: "ओपन डेटा मानक एवं SDMX",
      descriptionEn: "Publish machine-readable official statistics using DDI, SDMX, and standardized metadata schemas.",
      descriptionHi: "DDI, SDMX और मानकीकृत मेटाडेटा स्कीमा के साथ मशीन-पठनीय आधिकारिक आंकड़ों का प्रकाशन।",
      rubricL1: "Explains the purpose of metadata and open data portals.",
      rubricL2: "Maps spreadsheet indicators to basic metadata templates.",
      rubricL3: "Publishes validated datasets aligned with SDMX/DDI code lists.",
      rubricL4: "Designs interoperable cross-ministry data exchange schemas.",
      rubricL5: "Champions national open-data architecture and global reporting alignment.",
      validityMonths: 24,
    },
    {
      code: "BEHV-101",
      domain: "BEHAVIOURAL_MANAGERIAL" as const,
      nameEn: "Evidence-Based Policy Communication",
      nameHi: "साक्ष्य-आधारित नीति संचार",
      descriptionEn: "Translate statistical findings, uncertainty bounds, and trade-offs clearly for decision-makers.",
      descriptionHi: "निर्णय-कर्ताओं के लिए सांख्यिकीय निष्कर्षों और अनिश्चितता सीमाओं का स्पष्ट संचार।",
      rubricL1: "Summarizes headline numbers accurately in short notes.",
      rubricL2: "Prepares structured briefs with caveats and source citations.",
      rubricL3: "Presents analytical findings clearly to senior committees and stakeholders.",
      rubricL4: "Frames policy options using scenario comparisons and risk narratives.",
      rubricL5: "Advises ministries on high-stakes statistical communication and public trust.",
      validityMonths: 36,
    },
    {
      code: "BEHV-201",
      domain: "BEHAVIOURAL_MANAGERIAL" as const,
      nameEn: "Statistical Programme Leadership",
      nameHi: "सांख्यिकीय कार्यक्रम नेतृत्व",
      descriptionEn: "Coordinate multi-division teams, fieldwork timelines, quality reviews, and capacity building.",
      descriptionHi: "बहु-प्रभागीय टीमों, क्षेत्रीय कार्य समय-सीमा, गुणवत्ता समीक्षा और क्षमता निर्माण का समन्वय।",
      rubricL1: "Tracks personal deliverables against release calendars.",
      rubricL2: "Coordinates small task teams and documents meeting actions.",
      rubricL3: "Manages divisional milestones, risks, and trainer coordination.",
      rubricL4: "Directs cross-division programmes and mentors junior officers.",
      rubricL5: "Steers national statistical modernization and interagency partnerships.",
      validityMonths: 36,
    },
  ];

  const compMap = new Map<string, string>();
  for (const comp of competencies) {
    const record = await prisma.competency.upsert({
      where: { code: comp.code },
      update: comp,
      create: comp,
    });
    compMap.set(comp.code, record.id);
  }

  const benchmarks = [
    { designation: "Deputy Director", cadre: "ISS", divisionCode: null, kind: "CURRENT_ROLE" as const, code: "STAT-201", targetLevel: 4 },
    { designation: "Deputy Director", cadre: "ISS", divisionCode: null, kind: "CURRENT_ROLE" as const, code: "STAT-101", targetLevel: 3 },
    { designation: "Deputy Director", cadre: "ISS", divisionCode: null, kind: "CURRENT_ROLE" as const, code: "TECH-101", targetLevel: 3 },
    { designation: "Deputy Director", cadre: "ISS", divisionCode: null, kind: "CURRENT_ROLE" as const, code: "DGOV-101", targetLevel: 3 },
    { designation: "Deputy Director", cadre: "ISS", divisionCode: null, kind: "CURRENT_ROLE" as const, code: "DGOV-201", targetLevel: 3 },
    { designation: "Deputy Director", cadre: "ISS", divisionCode: null, kind: "CURRENT_ROLE" as const, code: "BEHV-101", targetLevel: 4 },
    { designation: "Deputy Director", cadre: "ISS", divisionCode: null, kind: "CAREER_PROGRESSION" as const, code: "BEHV-201", targetLevel: 4 },
    { designation: "Deputy Director", cadre: "ISS", divisionCode: "NAD", kind: "DIVISIONAL_MANDATE" as const, code: "TECH-201", targetLevel: 3 },
    { designation: "Statistical Officer", cadre: "SSS", divisionCode: null, kind: "CURRENT_ROLE" as const, code: "STAT-101", targetLevel: 3 },
    { designation: "Statistical Officer", cadre: "SSS", divisionCode: null, kind: "CURRENT_ROLE" as const, code: "TECH-101", targetLevel: 3 },
    { designation: "Statistical Officer", cadre: "SSS", divisionCode: null, kind: "CURRENT_ROLE" as const, code: "TECH-201", targetLevel: 2 },
    { designation: "Statistical Officer", cadre: "SSS", divisionCode: null, kind: "CURRENT_ROLE" as const, code: "DGOV-101", targetLevel: 2 },
    { designation: "Director (DIID)", cadre: "ISS", divisionCode: null, kind: "CURRENT_ROLE" as const, code: "DGOV-101", targetLevel: 4 },
    { designation: "Director (DIID)", cadre: "ISS", divisionCode: null, kind: "CURRENT_ROLE" as const, code: "DGOV-201", targetLevel: 4 },
    { designation: "Director (DIID)", cadre: "ISS", divisionCode: null, kind: "CURRENT_ROLE" as const, code: "BEHV-201", targetLevel: 5 },
  ];

  for (const bm of benchmarks) {
    const competencyId = compMap.get(bm.code);
    if (!competencyId) continue;

    const existing = await prisma.roleBenchmark.findFirst({
      where: {
        designation: bm.designation,
        cadre: bm.cadre,
        divisionCode: bm.divisionCode,
        kind: bm.kind,
        competencyId,
      },
    });
    if (!existing) {
      await prisma.roleBenchmark.create({
        data: {
          designation: bm.designation,
          cadre: bm.cadre,
          divisionCode: bm.divisionCode,
          kind: bm.kind,
          competencyId,
          targetLevel: bm.targetLevel,
          isMandatory: true,
        },
      });
    }
  }

  // Seed baseline evidence only if ledger is empty (keeps ledger append-only & seed idempotent).
  const existingEvidenceCount = await prisma.competencyEvidence.count();
  if (existingEvidenceCount === 0) {
    const ananyaId = userMap.get("MOSPI-OFF-001");
    const rohanId = userMap.get("MOSPI-OFF-002");
    const meeraId = userMap.get("NSSTA-TRN-001");
    const now = new Date();
    const monthsAgo = (m: number) => {
      const d = new Date(now.getTime());
      d.setUTCMonth(d.getUTCMonth() - m);
      return d;
    };
    const monthsAhead = (m: number) => {
      const d = new Date(now.getTime());
      d.setUTCMonth(d.getUTCMonth() + m);
      return d;
    };

    const seedRows = [
      { userId: ananyaId, code: "STAT-201", source: "HRMS_BASELINE" as const, level: 3, weight: 0.4, confidence: 0.45, observedAt: monthsAgo(6), expiresAt: monthsAhead(18), notes: "Imported from HRMS annual profile" },
      { userId: ananyaId, code: "STAT-201", source: "COURSE_COMPLETION" as const, level: 4, weight: 0.85, confidence: 0.82, observedAt: monthsAgo(2), expiresAt: monthsAhead(22), notes: "Completed SNA 2008 Refresher (NSSTA)" },
      { userId: ananyaId, code: "STAT-101", source: "HRMS_BASELINE" as const, level: 3, weight: 0.4, confidence: 0.45, observedAt: monthsAgo(8), expiresAt: monthsAhead(16), notes: "Imported from HRMS annual profile" },
      { userId: ananyaId, code: "TECH-101", source: "DIAGNOSTIC" as const, level: 2, weight: 0.8, confidence: 0.78, observedAt: monthsAgo(3), expiresAt: monthsAhead(15), notes: "Baseline R/Python diagnostic attempt" },
      { userId: ananyaId, code: "DGOV-101", source: "HRMS_BASELINE" as const, level: 2, weight: 0.4, confidence: 0.45, observedAt: monthsAgo(15), expiresAt: monthsAgo(3), notes: "Expired DPDP baseline — re-verification needed" },
      { userId: ananyaId, code: "BEHV-101", source: "SUPERVISOR_ENDORSEMENT" as const, level: 4, weight: 0.95, confidence: 0.9, verifiedById: meeraId ?? null, observedAt: monthsAgo(1), expiresAt: monthsAhead(35), notes: "Endorsed following annual review committee brief" },
      { userId: rohanId, code: "STAT-101", source: "DIAGNOSTIC" as const, level: 3, weight: 0.8, confidence: 0.78, observedAt: monthsAgo(2), expiresAt: monthsAhead(22), notes: "PLFS sampling diagnostic passed" },
      { userId: rohanId, code: "TECH-101", source: "HRMS_BASELINE" as const, level: 2, weight: 0.4, confidence: 0.45, observedAt: monthsAgo(4), expiresAt: monthsAhead(14), notes: "HRMS self-declared R familiarity" },
    ];

    for (const row of seedRows) {
      const competencyId = compMap.get(row.code);
      if (!row.userId || !competencyId) continue;
      await prisma.competencyEvidence.create({
        data: {
          userId: row.userId,
          competencyId,
          source: row.source,
          level: row.level,
          weight: row.weight,
          confidence: row.confidence,
          verifiedById: row.verifiedById ?? null,
          notes: row.notes,
          observedAt: row.observedAt,
          expiresAt: row.expiresAt,
        },
      });
    }
  }

  console.log("Seeded 4 divisions, 4 users, 8 FRAC competencies, 15 benchmarks, and baseline evidence.");
}

main()
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
