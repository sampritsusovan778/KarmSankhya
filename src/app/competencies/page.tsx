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
import { CompetencyEvidenceForm } from "@/components/competency-evidence-form";
import { CompetencyLectureButtons } from "@/components/competency-lecture-modal";

const DOMAIN_LABELS: Record<string, string> = {
  STATISTICAL: "Statistical",
  TECHNICAL: "Technical",
  DIGITAL_GOVERNANCE: "Digital Governance",
  BEHAVIOURAL_MANAGERIAL: "Behavioural / Managerial",
};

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

  const targetUserId =
    session.role === "ADMIN" || session.role === "TRAINER"
      ? params.userId
      : session.id;

  const [matrix, officials] = await Promise.all([
    getUserCompetencyMatrix(session, targetUserId),
    listOfficialsForSelect(session),
  ]);

  const activeCount = matrix.rows.filter((r) => r.effective.effectiveLevel !== null).length;
  const expiredCount = matrix.rows.filter((r) => r.effective.isExpired).length;
  const lowConfCount = matrix.rows.filter(
    (r) => r.targetLevel !== null && r.effective.isLowConfidence
  ).length;

  return (
    <AppShell user={session} locale={locale} activePath="/competencies">
      <div className="space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              {m.headingCompetencies}
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Subject: <span className="font-semibold text-slate-900">{matrix.subject.fullName}</span>{" "}
              ({matrix.subject.employeeCode} · {matrix.subject.designation} · {matrix.subject.cadre} ·{" "}
              {matrix.subject.divisionCode})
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

        <dl className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-lg border border-slate-200 bg-white p-4">
            <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Active Verified Skills
            </dt>
            <dd className="mt-1 text-2xl font-bold text-slate-900">
              {activeCount} / {matrix.rows.length}
            </dd>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white p-4">
            <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Low-Confidence Targets
            </dt>
            <dd className="mt-1 text-2xl font-bold text-amber-800">{lowConfCount}</dd>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white p-4">
            <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Expired Evidence Entries
            </dt>
            <dd className="mt-1 text-2xl font-bold text-red-800">{expiredCount}</dd>
          </div>
        </dl>

        <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-600">
              <tr>
                <th scope="col" className="px-4 py-3">Code</th>
                <th scope="col" className="px-4 py-3">Domain</th>
                <th scope="col" className="px-4 py-3">Competency</th>
                <th scope="col" className="px-4 py-3">Target</th>
                <th scope="col" className="px-4 py-3">Effective</th>
                <th scope="col" className="px-4 py-3">Confidence</th>
                <th scope="col" className="px-4 py-3">Status</th>
                <th scope="col" className="px-4 py-3">Learning Resources</th>
                <th scope="col" className="px-4 py-3">Ledger Entries</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {matrix.rows.map((row) => {
                const effLevel = row.effective.effectiveLevel;
                const statusBadge = row.effective.isExpired
                  ? { label: "EXPIRED", cls: "bg-red-50 text-red-800 border-red-200" }
                  : effLevel === null
                    ? { label: "NO EVIDENCE", cls: "bg-slate-100 text-slate-700 border-slate-200" }
                    : row.effective.hasManualOverride
                      ? { label: "OVERRIDE", cls: "bg-indigo-50 text-indigo-800 border-indigo-200" }
                      : row.effective.isLowConfidence
                        ? { label: "LOW CONFIDENCE", cls: "bg-amber-50 text-amber-900 border-amber-200" }
                        : { label: "VERIFIED", cls: "bg-emerald-50 text-emerald-900 border-emerald-200" };

                return (
                  <tr key={row.competencyId} className="align-top hover:bg-slate-50">
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-xs font-semibold text-slate-900">
                      {row.code}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-700">
                      {DOMAIN_LABELS[row.domain] ?? row.domain}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900">
                        {locale === "hi" ? row.nameHi : row.nameEn}
                      </p>
                      <details className="mt-1 text-xs text-slate-600">
                        <summary className="cursor-pointer font-medium text-blue-900 hover:underline">
                          View L1–L5 rubric ({row.validityMonths} mo validity)
                        </summary>
                        <ul className="mt-2 space-y-1 rounded border border-slate-200 bg-slate-50 p-2.5">
                          <li><strong>L1:</strong> {row.rubrics.l1}</li>
                          <li><strong>L2:</strong> {row.rubrics.l2}</li>
                          <li><strong>L3:</strong> {row.rubrics.l3}</li>
                          <li><strong>L4:</strong> {row.rubrics.l4}</li>
                          <li><strong>L5:</strong> {row.rubrics.l5}</li>
                        </ul>
                      </details>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-slate-800">
                      {row.targetLevel !== null ? `L${row.targetLevel}` : "—"}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-sm font-bold text-slate-900">
                      {effLevel !== null ? `L${effLevel}` : "—"}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-slate-700">
                      {Math.round(row.effective.confidence * 100)}%
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <span
                        className={`inline-flex rounded border px-2 py-0.5 text-[11px] font-semibold ${statusBadge.cls}`}
                      >
                        {statusBadge.label}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <CompetencyLectureButtons
                        competencyCode={row.code}
                        lectures={row.lectures}
                        studyMaterialCount={row.studyMaterialCount}
                      />
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {row.recentEvidence.length === 0 ? (
                        <span>0 entries</span>
                      ) : (
                        <ul className="space-y-1">
                          {row.recentEvidence.map((ev) => (
                            <li key={ev.id} className="font-mono text-[11px]">
                              {ev.source} · L{ev.level} (w={ev.weight})
                            </li>
                          ))}
                        </ul>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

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
