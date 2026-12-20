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
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              {m.headingCompetencies}
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Subject:{" "}
              <span className="font-semibold text-slate-900">
                {matrix.subject.fullName}
              </span>{" "}
              ({matrix.subject.employeeCode} · {matrix.subject.designation} ·{" "}
              {matrix.subject.cadre} · {matrix.subject.divisionCode})
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {session.role === "ADMIN" && (
              <>
                <Link
                  href="/competencies/benchmarks"
                  className="rounded border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100"
                >
                  Role Benchmarks
                </Link>
                <Link
                  href="/competencies/import"
                  className="rounded bg-blue-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-950"
                >
                  HRMS Import
                </Link>
              </>
            )}
          </div>
        </div>

        {session.role === "ADMIN" && (
          <nav
            aria-label="Competency governance tabs"
            className="flex flex-wrap gap-1 border-b border-slate-200"
          >
            <Link
              href="/competencies"
              aria-current="page"
              className="border-b-2 border-blue-900 px-4 py-2 text-sm font-semibold text-blue-900"
            >
              Competency Matrix
            </Link>
            <Link
              href="/competencies/benchmarks"
              className="border-b-2 border-transparent px-4 py-2 text-sm font-medium text-slate-600 hover:text-slate-900"
            >
              Role Benchmarks
            </Link>
            <Link
              href="/competencies/import"
              className="border-b-2 border-transparent px-4 py-2 text-sm font-medium text-slate-600 hover:text-slate-900"
            >
              HRMS Import
            </Link>
          </nav>
        )}

        {(session.role === "ADMIN" || session.role === "TRAINER") && (
          <div className="flex flex-wrap items-center gap-2 rounded-lg border border-slate-200 bg-white p-3">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-600">
              Inspect Official:
            </span>
            {officials.map((o) => {
              const selected = o.id === matrix.subject.id;
              return (
                <Link
                  key={o.id}
                  href={`/competencies?userId=${encodeURIComponent(o.id)}`}
                  className={`rounded px-2.5 py-1 text-xs font-medium ${
                    selected
                      ? "bg-blue-900 text-white"
                      : "border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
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
          <section className="space-y-2">
            <h2 className="text-base font-semibold text-slate-900">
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
