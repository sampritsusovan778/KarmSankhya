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

  for (const user of users) {
    const divisionId = divisionMap.get(user.divisionCode);
    if (!divisionId) continue;

    await prisma.user.upsert({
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
  }

  console.log("Seeded 4 MoSPI divisions and 4 demo accounts.");
}

main()
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
