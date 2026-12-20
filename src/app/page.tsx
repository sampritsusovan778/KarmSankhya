import Link from "next/link";
import { ShieldCheck, Layers, BookOpenCheck, FileCheck2 } from "lucide-react";
import { getCurrentSession } from "@/lib/auth/session";
import { getActiveLocale } from "@/lib/i18n/server";
import { LanguageToggle } from "@/components/language-toggle";

const PILLARS_EN = [
  {
    icon: Layers,
    title: "4-Domain FRAC Competency Framework",
    body: "Structured L1–L5 rubrics across Statistical, Technical, Digital Governance, and Behavioural/Managerial domains with role, divisional mandate, and progression benchmarks.",
  },
  {
    icon: BookOpenCheck,
    title: "iGOT Karmayogi & NSSTA TPAC Pathways",
    body: "Normalized learning registry with prerequisite DAG validation and weekly-hour-budgeted Individual Development Plans tied to verified skill gaps.",
  },
  {
    icon: FileCheck2,
    title: "SME-Governed, Citation-Linked Assessments",
    body: "Two-stage question generation strictly enters as DRAFT with chunk provenance. Only human-reviewed ACTIVE items appear in live learner exams.",
  },
  {
    icon: ShieldCheck,
    title: "Append-Only Evidence Ledger & Audit Trail",
    body: "Source-weighted evidence entries with validity windows and division/cadre-scoped RBAC/ABAC backed by transactional audit logging.",
  },
];

const PILLARS_HI = [
  {
    icon: Layers,
    title: "4-क्षेत्रीय FRAC दक्षता ढाँचा",
    body: "सांख्यिकीय, तकनीकी, डिजिटल शासन और व्यवहार/प्रबंधकीय क्षेत्रों में L1–L5 रूब्रिक एवं भूमिका-आधारित मानक।",
  },
  {
    icon: BookOpenCheck,
    title: "iGOT कर्मयोगी और NSSTA TPAC मार्ग",
    body: "पूर्व-आवश्यकता DAG सत्यापन और साप्ताहिक समय बजट के साथ सत्यापित कौशल अंतराल से जुड़ी व्यक्तिगत विकास योजनाएँ।",
  },
  {
    icon: FileCheck2,
    title: "SME-नियंत्रित, उद्धरण-आधारित मूल्यांकन",
    body: "AI-जनित प्रश्न हमेशा स्रोत अंश के साथ DRAFT के रूप में सहेजे जाते हैं। केवल समीक्षित ACTIVE प्रश्न ही परीक्षा में आते हैं।",
  },
  {
    icon: ShieldCheck,
    title: "अपरिवर्तनीय साक्ष्य बही एवं ऑडिट ट्रेल",
    body: "वैधता अवधि सहित स्रोत-भारित साक्ष्य और प्रभाग/कैडर-आधारित RBAC/ABAC नियंत्रण एवं लेन-देन ऑडिट लॉग।",
  },
];

export default async function LandingPage() {
  const session = await getCurrentSession();
  const locale = await getActiveLocale(session?.preferredLang);
  const isHi = locale === "hi";
  const pillars = isHi ? PILLARS_HI : PILLARS_EN;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded focus:bg-blue-900 focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
      >
        {isHi ? "मुख्य सामग्री पर जाएं" : "Skip to main content"}
      </a>

      <div
        className="h-1 w-full bg-gradient-to-r from-amber-600 via-white to-emerald-700"
        aria-hidden="true"
      />

      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div
              className="flex h-10 w-10 items-center justify-center rounded-md bg-blue-900 text-sm font-bold text-white"
              aria-hidden="true"
            >
              SK
            </div>
            <div>
              <p className="text-lg font-bold tracking-tight text-slate-900">
                {isHi ? "संख्याकर्म" : "SankhyaKarm"}
              </p>
              <p className="text-xs font-medium text-slate-600">MoSPI · DIID · NSSTA</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <LanguageToggle locale={locale} label={isHi ? "भाषा" : "Language"} />
            <Link
              href={session ? "/dashboard" : "/login"}
              className="rounded-md bg-blue-900 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-950"
            >
              {session
                ? isHi
                  ? "डैशबोर्ड पर जाएं"
                  : "Go to Dashboard"
                : isHi
                  ? "साइन इन करें"
                  : "Sign In"}
            </Link>
          </div>
        </div>
      </header>

      <main id="main-content" className="mx-auto max-w-6xl space-y-12 px-4 py-12 sm:px-6">
        <section className="rounded-xl border border-slate-200 bg-white p-8">
          <p className="text-xs font-semibold uppercase tracking-wider text-blue-900">
            {isHi
              ? "भारत की आधिकारिक सांख्यिकी प्रणाली"
              : "India's Official Statistical System"}
          </p>
          <h1 className="mt-2 max-w-3xl text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
            {isHi
              ? "कौशल बुद्धिमत्ता एवं दक्षता प्रबंधन मंच"
              : "Skill Intelligence & Competency Management Platform"}
          </h1>
          <p className="mt-4 max-w-3xl text-base leading-relaxed text-slate-700">
            {isHi
              ? "सांख्यिकी और कार्यक्रम कार्यान्वयन मंत्रालय (MoSPI), DIID और NSSTA के अधिकारियों, प्रशिक्षकों और प्रशासकों के लिए एक संरचित FRAC-आधारित क्षमता निर्माण प्रणाली।"
              : "A closed-loop operational platform for MoSPI, DIID, and NSSTA officials, trainers, and administrators—connecting verified competency ledgers, constraint-aware iGOT Karmayogi and NSSTA TPAC pathways, and SME-governed assessments."}
          </p>

          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              href={session ? "/dashboard" : "/login"}
              className="rounded-md bg-blue-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-950"
            >
              {session
                ? isHi
                  ? "कार्यक्षेत्र खोलें"
                  : "Open Workspace"
                : isHi
                  ? "आधिकारिक साइन इन"
                  : "Official Sign In"}
            </Link>
            <a
              href="#framework"
              className="rounded-md border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-100"
            >
              {isHi ? "ढाँचा देखें" : "Explore Framework"}
            </a>
          </div>
        </section>

        <section id="framework" aria-labelledby="pillars-heading" className="space-y-4">
          <h2 id="pillars-heading" className="text-xl font-bold text-slate-900">
            {isHi ? "प्रमुख क्षमता स्तंभ" : "Core Operational Pillars"}
          </h2>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {pillars.map((p) => {
              const Icon = p.icon;
              return (
                <article key={p.title} className="rounded-lg border border-slate-200 bg-white p-6">
                  <Icon className="h-5 w-5 text-blue-900" aria-hidden="true" />
                  <h3 className="mt-3 text-base font-bold text-slate-900">{p.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">{p.body}</p>
                </article>
              );
            })}
          </div>
        </section>

        <section className="rounded-lg border border-slate-200 bg-white p-6">
          <h2 className="text-base font-bold text-slate-900">
            {isHi ? "भूमिका-आधारित कार्यप्रवाह" : "Role-Scoped Access Boundaries"}
          </h2>
          <dl className="mt-4 grid grid-cols-1 gap-4 text-sm sm:grid-cols-3">
            <div className="rounded border border-slate-200 bg-slate-50 p-4">
              <dt className="font-bold text-slate-900">
                {isHi ? "अधिकारी / शिक्षार्थी" : "Official / Learner"}
              </dt>
              <dd className="mt-1 text-slate-600">
                {isHi
                  ? "दक्षता मैट्रिक्स, कौशल अंतराल, निदान प्रश्नोत्तरी, IDP और एकीकृत शिक्षण पुस्तकालय।"
                  : "Competency matrix, skill gaps, diagnostic quizzes, IDP pathways, and unified learning library."}
              </dd>
            </div>
            <div className="rounded border border-slate-200 bg-slate-50 p-4">
              <dt className="font-bold text-slate-900">
                {isHi ? "NSSTA प्रशिक्षक / SME" : "NSSTA Trainer / SME"}
              </dt>
              <dd className="mt-1 text-slate-600">
                {isHi
                  ? "प्रशिक्षण सामग्री अपलोड, प्रश्न बैंक समीक्षा, आइटम टेलीमेट्री और बैच समन्वय।"
                  : "Material ingestion, SME question bank governance, item telemetry, and endorsement workflows."}
              </dd>
            </div>
            <div className="rounded border border-slate-200 bg-slate-50 p-4">
              <dt className="font-bold text-slate-900">
                {isHi ? "प्रभाग / DIID प्रशासक" : "Division / DIID Admin"}
              </dt>
              <dd className="mt-1 text-slate-600">
                {isHi
                  ? "भूमिका मानक, HRMS आयात, iGOT सिंक, दक्षता हीटमैप और ऑडिट ट्रेल।"
                  : "Role benchmarks, HRMS imports, iGOT reconciliation, readiness heatmaps, and immutable audit logs."}
              </dd>
            </div>
          </dl>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-4 text-xs text-slate-600 sm:px-6">
          <p>
            {isHi
              ? "संख्याकर्म · सांख्यिकी और कार्यक्रम कार्यान्वयन मंत्रालय (MoSPI)"
              : "SankhyaKarm · Ministry of Statistics and Programme Implementation (MoSPI)"}
          </p>
          <p>WCAG 2.1 AA · EN / हिन्दी</p>
        </div>
      </footer>
    </div>
  );
}
