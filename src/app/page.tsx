import Link from "next/link";
import {
  ArrowRight,
  BookOpenCheck,
  FileCheck2,
  Layers,
  ShieldCheck,
} from "lucide-react";
import { getCurrentSession } from "@/lib/auth/session";
import { getActiveLocale } from "@/lib/i18n/server";
import { LanguageToggle } from "@/components/language-toggle";
import { ScannerBelt } from "@/components/landing/scanner-belt";

const PILLARS_EN = [
  {
    num: "01",
    icon: Layers,
    title: "4-Domain FRAC Competency Framework",
    body: "Structured L1–L5 proficiency rubrics across Statistical, Technical, Digital Governance, and Behavioural/Managerial domains with role, mandate, and progression benchmarks.",
  },
  {
    num: "02",
    icon: BookOpenCheck,
    title: "iGOT Karmayogi & NSSTA TPAC Pathways",
    body: "Normalized learning registry with prerequisite DAG validation and weekly-hour-budgeted Individual Development Plans tied directly to verified skill gaps.",
  },
  {
    num: "03",
    icon: FileCheck2,
    title: "SME-Governed, Citation-Linked Assessments",
    body: "Two-stage question authoring enters strictly as DRAFT with source-chunk provenance. Only human-reviewed ACTIVE items appear in proctored learner exams.",
  },
  {
    num: "04",
    icon: ShieldCheck,
    title: "Append-Only Evidence Ledger & Audit Trail",
    body: "Source-weighted evidence entries with validity windows and division/cadre-scoped RBAC/ABAC backed by atomic transactional audit logs.",
  },
];

const PILLARS_HI = [
  {
    num: "01",
    icon: Layers,
    title: "4-क्षेत्रीय FRAC दक्षता ढाँचा",
    body: "सांख्यिकीय, तकनीकी, डिजिटल शासन और व्यवहार/प्रबंधकीय क्षेत्रों में L1–L5 रूब्रिक एवं भूमिका-आधारित मानक।",
  },
  {
    num: "02",
    icon: BookOpenCheck,
    title: "iGOT कर्मयोगी और NSSTA TPAC मार्ग",
    body: "पूर्व-आवश्यकता DAG सत्यापन और साप्ताहिक समय बजट के साथ सत्यापित कौशल अंतराल से जुड़ी व्यक्तिगत विकास योजनाएँ।",
  },
  {
    num: "03",
    icon: FileCheck2,
    title: "SME-नियंत्रित, उद्धरण-आधारित मूल्यांकन",
    body: "स्रोत अंश के साथ DRAFT के रूप में सहेजे गए प्रश्न। केवल समीक्षित ACTIVE प्रश्न ही निरीक्षित परीक्षा में आते हैं।",
  },
  {
    num: "04",
    icon: ShieldCheck,
    title: "अपरिवर्तनीय साक्ष्य बही एवं ऑडिट ट्रेल",
    body: "वैधता अवधि सहित स्रोत-भारित साक्ष्य और प्रभाग/कैडर-आधारित RBAC/ABAC नियंत्रण एवं लेन-देन ऑडिट लॉग।",
  },
];

const ROLES_EN = [
  {
    badge: "LEARNER",
    title: "Official / Learner",
    desc: "Competency matrix, deterministic skill gaps, diagnostic quizzes, logical IDP pathways, and unified learning library.",
  },
  {
    badge: "FACULTY",
    title: "NSSTA Trainer / SME",
    desc: "Material ingestion, manual & AI-assisted DRAFT MCQ authoring, proctored integrity resolution, and cohort telemetry.",
  },
  {
    badge: "GOVERNANCE",
    title: "Division / DIID Admin",
    desc: "Workforce directory, role benchmarks, HRMS bulk imports, ranked TPAC nominations, iGOT sync, and audit exports.",
  },
];

const ROLES_HI = [
  {
    badge: "शिक्षार्थी",
    title: "अधिकारी / शिक्षार्थी",
    desc: "दक्षता मैट्रिक्स, कौशल अंतराल, निदान प्रश्नोत्तरी, IDP और एकीकृत शिक्षण पुस्तकालय।",
  },
  {
    badge: "संकाय",
    title: "NSSTA प्रशिक्षक / SME",
    desc: "प्रशिक्षण सामग्री अपलोड, प्रश्न बैंक समीक्षा, आइटम टेलीमेट्री और बैच समन्वय।",
  },
  {
    badge: "शासन",
    title: "प्रभाग / DIID प्रशासक",
    desc: "भूमिका मानक, HRMS आयात, TPAC नामांकन रैंकिंग, iGOT सिंक, दक्षता हीटमैप और ऑडिट ट्रेल।",
  },
];

export default async function LandingPage() {
  const session = await getCurrentSession();
  const locale = await getActiveLocale(session?.preferredLang);
  const isHi = locale === "hi";
  const pillars = isHi ? PILLARS_HI : PILLARS_EN;
  const roles = isHi ? ROLES_HI : ROLES_EN;

  return (
    <div className="min-h-screen bg-[#EEF0F2] text-[#0F1115]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-[#FF5A1F] focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
      >
        {isHi ? "मुख्य सामग्री पर जाएं" : "Skip to main content"}
      </a>

      <div
        className="h-0.5 w-full bg-gradient-to-r from-[#FF5A1F] via-white to-[#047857]"
        aria-hidden="true"
      />

      {/* Minimal 56px Distill-proportioned Top Nav */}
      <header className="sticky top-0 z-40 border-b border-[#D7DCE2] bg-[#EEF0F2]/90 backdrop-blur-sm">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <span
              className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#0F1115] font-mono text-xs font-semibold text-white"
              aria-hidden="true"
            >
              SK
            </span>
            <span className="text-sm font-semibold tracking-tight text-[#0F1115]">
              {isHi ? "संख्याकर्म" : "SankhyaKarm"}
            </span>
          </Link>

          <nav
            aria-label="Landing sections"
            className="hidden items-center gap-7 text-xs font-medium text-[#646B75] md:flex"
          >
            <a href="#framework" className="transition-colors hover:text-[#0F1115]">
              {isHi ? "ढाँचा" : "Framework"}
            </a>
            <a href="#roles" className="transition-colors hover:text-[#0F1115]">
              {isHi ? "कार्यक्षेत्र" : "Workspaces"}
            </a>
            <a href="#governance" className="transition-colors hover:text-[#0F1115]">
              {isHi ? "शासन" : "Governance"}
            </a>
          </nav>

          <div className="flex items-center gap-3">
            <LanguageToggle locale={locale} label={isHi ? "भाषा" : "Language"} />
            <Link
              href={session ? "/dashboard" : "/login"}
              className="hidden text-xs font-semibold text-[#2A2E35] transition-colors hover:text-[#0F1115] sm:inline-block"
            >
              {session ? (isHi ? "डैशबोर्ड" : "Dashboard") : isHi ? "साइन इन" : "Sign In"}
            </Link>
            <Link
              href={session ? "/dashboard" : "/login"}
              className="sk-btn-hot px-4 py-1.5 text-xs"
            >
              {session
                ? isHi
                  ? "कार्यक्षेत्र खोलें"
                  : "Open Workspace"
                : isHi
                  ? "आधिकारिक साइन इन"
                  : "Official Sign In"}
            </Link>
          </div>
        </div>
      </header>

      <main id="main-content">
        {/* Hero Stage: Editorial Copy + Full-Width Interactive ScannerBelt */}
        <section className="flex min-h-[760px] flex-col justify-between pt-10 lg:h-[calc(100svh-58px)] lg:min-h-[720px] lg:pt-12">
          <div className="mx-auto grid w-full max-w-7xl grid-cols-1 items-end gap-8 px-4 sm:px-6 lg:grid-cols-[1fr_36vw]">
            <div>
              <p className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-[#646B75]">
                {isHi
                  ? "भारत की आधिकारिक सांख्यिकी प्रणाली · MoSPI"
                  : "INDIA'S OFFICIAL STATISTICAL SYSTEM · MOSPI"}
              </p>
              <h1 className="mt-3 font-serif text-4xl font-normal leading-[1.06] tracking-[-0.025em] text-[#0F1115] sm:text-5xl lg:text-[62px]">
                {isHi ? (
                  <>
                    अधिकारियों के लिए निर्मित।
                    <br />
                    <em className="italic text-[#FF5A1F]">प्रमाणीकरण सहित।</em>
                  </>
                ) : (
                  <>
                    Built for officials.
                    <br />
                    <em className="italic text-[#FF5A1F]">Verified by design.</em>
                  </>
                )}
              </h1>
            </div>

            <div className="space-y-5 pb-1">
              <p className="max-w-md text-sm leading-relaxed text-[#2A2E35]">
                {isHi
                  ? "सांख्यिकी और कार्यक्रम कार्यान्वयन मंत्रालय (MoSPI), DIID और NSSTA के अधिकारियों, प्रशिक्षकों और प्रशासकों के लिए एक बंद-लूप FRAC कौशल बुद्धिमत्ता मंच।"
                  : "A closed-loop operational platform for MoSPI, DIID, and NSSTA—connecting append-only competency ledgers, constraint-aware iGOT Karmayogi & TPAC pathways, and SME-governed proctored assessments."}
              </p>
              <div className="flex flex-wrap items-center gap-3">
                <Link
                  href={session ? "/dashboard" : "/login"}
                  className="sk-btn-hot px-5 py-2.5 text-sm"
                >
                  <span>
                    {session
                      ? isHi
                        ? "कार्यक्षेत्र खोलें"
                        : "Open Workspace"
                      : isHi
                        ? "आधिकारिक साइन इन"
                        : "Explore Platform"}
                  </span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <a
                  href="#framework"
                  className="inline-flex items-center rounded-full border border-[#D7DCE2] bg-white px-5 py-2.5 text-sm font-medium text-[#0F1115] transition-colors hover:border-[#0F1115]"
                >
                  {isHi ? "ढाँचा देखें" : "Explore Framework"}
                </a>
              </div>
            </div>
          </div>

          <div className="mt-8 w-full lg:mt-4">
            <ScannerBelt locale={locale} />
          </div>
        </section>

        {/* Section 01: Operational Pillars (#FFFFFF band) */}
        <section
          id="framework"
          aria-labelledby="pillars-heading"
          className="border-t border-[#D7DCE2] bg-white py-20"
        >
          <div className="mx-auto max-w-7xl space-y-10 px-4 sm:px-6">
            <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E2E6EC] pb-6">
              <div>
                <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[#FF5A1F]">
                  {isHi ? "01 · प्रमुख क्षमता स्तंभ" : "01 · Operational Pillars"}
                </p>
                <h2
                  id="pillars-heading"
                  className="mt-2 font-serif text-3xl font-normal tracking-tight text-[#0F1115] sm:text-4xl"
                >
                  {isHi
                    ? "हर दक्षता निर्णय के पीछे सत्यापित प्रमाण"
                    : "Deterministic evidence behind every training decision"}
                </h2>
              </div>
              <p className="max-w-sm text-xs leading-relaxed text-[#646B75]">
                {isHi
                  ? "कोई नकली डेटा नहीं। सभी स्कोर, अंतराल और सिफारिशें सीधे PostgreSQL और शुद्ध डोमेन नियमों से गणना की जाती हैं।"
                  : "Zero silent mocks. Every score, gap, nomination, and audit record is derived deterministically from PostgreSQL."}
              </p>
            </div>

            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              {pillars.map((p) => {
                const Icon = p.icon;
                return (
                  <article
                    key={p.num}
                    className="sk-card sk-card-interactive p-7"
                  >
                    <div className="flex items-center justify-between">
                      <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#EEF0F2] text-[#0F1115]">
                        <Icon className="h-5 w-5" aria-hidden="true" />
                      </span>
                      <span className="font-mono text-xs font-semibold text-[#9DA4AE]">
                        {p.num}
                      </span>
                    </div>
                    <h3 className="mt-5 font-serif text-2xl font-normal tracking-tight text-[#0F1115]">
                      {p.title}
                    </h3>
                    <p className="mt-2.5 text-sm leading-relaxed text-[#2A2E35]">
                      {p.body}
                    </p>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        {/* Section 02: Role-Scoped Governance (#EEF0F2 band) */}
        <section
          id="roles"
          aria-labelledby="roles-heading"
          className="border-t border-[#D7DCE2] bg-[#EEF0F2] py-20"
        >
          <div id="governance" className="mx-auto max-w-7xl space-y-10 px-4 sm:px-6">
            <div className="max-w-2xl">
              <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[#FF5A1F]">
                {isHi ? "02 · भूमिका-आधारित शासन" : "02 · Role-Scoped Governance"}
              </p>
              <h2
                id="roles-heading"
                className="mt-2 font-serif text-3xl font-normal tracking-tight text-[#0F1115] sm:text-4xl"
              >
                {isHi
                  ? "तीन समर्पित कार्यक्षेत्र, एक एकीकृत बही"
                  : "Three dedicated workspaces, one authoritative ledger"}
              </h2>
            </div>

            <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
              {roles.map((r) => (
                <article
                  key={r.badge}
                  className="sk-card sk-card-interactive flex flex-col justify-between p-7"
                >
                  <div>
                    <span className="inline-flex rounded-full border border-[#FF5A1F]/30 bg-[#FFE1D3] px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#B8380B]">
                      {r.badge}
                    </span>
                    <h3 className="mt-4 font-serif text-2xl font-normal tracking-tight text-[#0F1115]">
                      {r.title}
                    </h3>
                    <p className="mt-2.5 text-sm leading-relaxed text-[#2A2E35]">
                      {r.desc}
                    </p>
                  </div>
                  <div className="mt-6 border-t border-[#E2E6EC] pt-4">
                    <Link
                      href={session ? "/dashboard" : "/login"}
                      className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-[#0F1115] transition-colors hover:text-[#FF5A1F]"
                    >
                      <span>{isHi ? "कार्यक्षेत्र खोलें" : "Enter Workspace"}</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#D7DCE2] bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-6 font-mono text-[11px] text-[#646B75] sm:px-6">
          <p>
            {isHi
              ? "संख्याकर्म · सांख्यिकी और कार्यक्रम कार्यान्वयन मंत्रालय (MoSPI)"
              : "SankhyaKarm · Ministry of Statistics and Programme Implementation (MoSPI)"}
          </p>
          <p>MoSPI · DIID · NSSTA · WCAG 2.1 AA · EN / हिन्दी</p>
        </div>
      </footer>
    </div>
  );
}
