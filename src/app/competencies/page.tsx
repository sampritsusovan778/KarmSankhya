import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentSession } from "@/lib/auth/session";
import { MESSAGES } from "@/lib/i18n/messages";
import { getActiveLocale } from "@/lib/i18n/server";
import {
  getUserCompetencyMatrix,
  listOfficialsForSelect,
} from "@/modules/competency";
import { AppShell } from "@/components/app-shell";
import { CompetencyStatusPie } from "@/components/charts";
import { CompetencyEvidenceForm } from "@/components/competency-evidence-form";
import {
  CompetencyExplorer,
  type ExplorerCompetencyRow,
} from "@/components/competency-explorer";

export default async function CompetenciesPage({
  searchParams,
}: {
  searchParams: Promise<{ userId?: string }>;
}) {
  const session = await getCurrentSession();
  if (!session) {
    redirect("/login");
  }

  const locale = await getActiveLocale(session.preferredLang);
  const m = MESSAGES[locale];
  const params = await searchParams;

  const isStaff = session.role === "ADMIN" || session.role === "TRAINER";
  const officials = isStaff ? await listOfficialsForSelect(session) : [];
  const defaultTrainee = isStaff
    ? officials.find((o) => o.role === "OFFICIAL") ?? officials[0]
    : undefined;

  const targetUserId = isStaff
    ? (params.userId ?? defaultTrainee?.id ?? session.id)
    : session.id;

  const matrix = await getUserCompetencyMatrix(session, targetUserId);

  const activeCount = matrix.rows.filter(
    (r) => r.effective.effectiveLevel !== null
  ).length;
  const expiredCount = matrix.rows.filter((r) => r.effective.isExpired).length;
  const lowConfCount = matrix.rows.filter(
    (r) => r.targetLevel !== null && r.effective.isLowConfidence
  ).length;

  const explorerRows: ExplorerCompetencyRow[] = matrix.rows.map((row) => ({
    competencyId: row.competencyId,
    code: row.code,
    domain: row.domain,
    nameEn: row.nameEn,
    nameHi: row.nameHi,
    descriptionEn: row.descriptionEn,
    descriptionHi: row.descriptionHi,
    validityMonths: row.validityMonths,
    targetLevel: row.targetLevel,
    effectiveLevel: row.effective.effectiveLevel,
    confidence: row.effective.confidence,
    isExpired: row.effective.isExpired,
    isLowConfidence: row.effective.isLowConfidence,
    hasManualOverride: row.effective.hasManualOverride,
    recentEvidence: row.recentEvidence.map((ev) => ({
      id: ev.id,
      source: ev.source,
      level: ev.level,
      weight: ev.weight,
      confidence: ev.confidence,
      notes: ev.notes,
      observedAt: ev.observedAt,
      expiresAt: ev.expiresAt,
      verifiedByEmail: ev.verifiedByEmail,
    })),
    lectures: row.lectures,
    studyMaterialCount: row.studyMaterialCount,
  }));

  return (
    <AppShell user={session} locale={locale} activePath="/competencies">
      <div className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[#FF5A1F]">
              FRAC Ontology · Immutable Ledger
            </p>
            <h1 className="mt-1 font-serif text-3xl font-normal tracking-tight text-[#0F1115]">
              {m.headingCompetencies}
            </h1>
            <p className="mt-1 font-mono text-xs text-[#646B75]">
              Subject:{" "}
              <span className="font-semibold text-[#0F1115]">
                {matrix.subject.fullName}
              </span>{" "}
              ({matrix.subject.employeeCode} · {matrix.subject.designation} ·{" "}
              {matrix.subject.cadre} · {matrix.subject.divisionCode})
            </p>
          </div>
        </div>

        {session.role === "ADMIN" && (
          <nav
            aria-label="Competency governance tabs"
            className="flex flex-wrap gap-1 border-b border-[#D7DCE2]"
          >
            <Link
              href="/competencies"
              aria-current="page"
              className="border-b-2 border-[#FF5A1F] px-4 py-2 text-xs font-semibold text-[#0F1115]"
            >
              Competency Matrix
            </Link>
            <Link
              href="/competencies/benchmarks"
              className="border-b-2 border-transparent px-4 py-2 text-xs font-medium text-[#646B75] hover:text-[#0F1115]"
            >
              Role Benchmarks
            </Link>
            <Link
              href="/competencies/import"
              className="border-b-2 border-transparent px-4 py-2 text-xs font-medium text-[#646B75] hover:text-[#0F1115]"
            >
              HRMS Import
            </Link>
          </nav>
        )}

        {(session.role === "ADMIN" || session.role === "TRAINER") && (
          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[#D7DCE2] bg-white p-3">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#646B75]">
              Inspect Official:
            </span>
            {officials.map((o) => {
              const selected = o.id === matrix.subject.id;
              return (
                <Link
                  key={o.id}
                  href={`/competencies?userId=${encodeURIComponent(o.id)}`}
                  className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                    selected
                      ? "bg-[#0F1115] text-white"
                      : "border border-[#D7DCE2] bg-[#F7F8FA] text-[#2A2E35] hover:border-[#0F1115]"
                  }`}
                >
                  {o.fullName} ({o.division.code})
                </Link>
              );
            })}
          </div>
        )}

        <CompetencyStatusPie
          activeVerifiedCount={activeCount}
          lowConfidenceCount={lowConfCount}
          expiredCount={expiredCount}
          totalCompetencies={matrix.rows.length}
        />

        <CompetencyExplorer rows={explorerRows} locale={locale} />

        {(session.role === "ADMIN" || session.role === "TRAINER") && (
          <section className="space-y-2.5 pt-2">
            <h2 className="font-serif text-xl font-normal text-[#0F1115]">
              Append Verification Evidence (Immutable Ledger)
            </h2>
            <CompetencyEvidenceForm
              role={session.role}
              competencies={matrix.rows.map((r) => ({
                id: r.competencyId,
                code: r.code,
                nameEn: r.nameEn,
              }))}
              officials={officials.map((o) => ({
                id: o.id,
                fullName: o.fullName,
                employeeCode: o.employeeCode,
                divisionCode: o.division.code,
              }))}
            />
          </section>
        )}
      </div>
    </AppShell>
  );
}
