import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentSession } from "@/lib/auth/session";
import { MESSAGES } from "@/lib/i18n/messages";
import { getActiveLocale } from "@/lib/i18n/server";
import { getUserGapReport, listOfficialsForSelect } from "@/modules/competency";
import { AppShell } from "@/components/app-shell";

const LENS_LABELS: Record<string, string> = {
  CURRENT_ROLE: "Current Role",
  DIVISIONAL_MANDATE: "Divisional Mandate",
  CAREER_PROGRESSION: "Career Progression",
};

const PRIORITY_STYLES: Record<string, string> = {
  CRITICAL: "border-red-200 bg-red-50 text-red-800",
  HIGH: "border-amber-200 bg-amber-50 text-amber-900",
  MEDIUM: "border-blue-200 bg-blue-50 text-blue-900",
  LOW: "border-slate-200 bg-slate-100 text-slate-700",
  MET: "border-emerald-200 bg-emerald-50 text-emerald-900",
};

export default async function GapsPage({
  searchParams,
}: {
  searchParams: Promise<{ userId?: string }>;
}) {
  const session = await getCurrentSession();
  if (!session) redirect("/login");

  const locale = await getActiveLocale(session.preferredLang);
  const m = MESSAGES[locale];
  const params = await searchParams;
  const targetUserId =
    session.role === "ADMIN" || session.role === "TRAINER" ? params.userId : session.id;

  const [report, officials] = await Promise.all([
    getUserGapReport(session, targetUserId),
    listOfficialsForSelect(session),
  ]);

  const { summary, subject } = report;

  return (
    <AppShell user={session} locale={locale} activePath="/gaps">
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            {m.headingGaps}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Deterministic benchmark evaluation for{" "}
            <span className="font-semibold text-slate-900">{subject.fullName}</span> (
            {subject.designation} · {subject.cadre} · {subject.divisionCode}) across current role,
            divisional mandates, and career progression lenses.
          </p>
        </div>

        {(session.role === "ADMIN" || session.role === "TRAINER") && (
          <div className="flex flex-wrap items-center gap-2 rounded-lg border border-slate-200 bg-white p-3">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-600">
              Inspect Official:
            </span>
            {officials.map((o) => (
              <Link
                key={o.id}
                href={`/gaps?userId=${encodeURIComponent(o.id)}`}
                className={`rounded px-2.5 py-1 text-xs font-medium ${
                  o.id === subject.id
                    ? "bg-blue-900 text-white"
                    : "border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                }`}
              >
                {o.fullName} ({o.division.code})
              </Link>
            ))}
          </div>
        )}

        <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <div className="rounded-lg border border-slate-200 bg-white p-4">
            <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Readiness
            </dt>
            <dd className="mt-1 text-2xl font-bold text-slate-900">{summary.readinessPercent}%</dd>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white p-4">
            <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Benchmarks Met
            </dt>
            <dd className="mt-1 text-2xl font-bold text-emerald-800">
              {summary.metCount} / {summary.totalBenchmarks}
            </dd>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white p-4">
            <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Critical Gaps
            </dt>
            <dd className="mt-1 text-2xl font-bold text-red-800">{summary.criticalCount}</dd>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white p-4">
            <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Diagnostics Needed
            </dt>
            <dd className="mt-1 text-2xl font-bold text-amber-800">
              {summary.diagnosticRecommendedCount}
            </dd>
          </div>
        </dl>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {(["CURRENT_ROLE", "DIVISIONAL_MANDATE", "CAREER_PROGRESSION"] as const).map((lens) => {
            const data = summary.byLens[lens];
            return (
              <div key={lens} className="rounded-lg border border-slate-200 bg-white p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  {LENS_LABELS[lens]}
                </p>
                <p className="mt-1 text-sm font-semibold text-slate-900">
                  {data.met} met · {data.gaps} gap(s) of {data.total}
                </p>
              </div>
            );
          })}
        </div>

        <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-600">
              <tr>
                <th scope="col" className="px-4 py-3">Priority</th>
                <th scope="col" className="px-4 py-3">Competency</th>
                <th scope="col" className="px-4 py-3">Lens</th>
                <th scope="col" className="px-4 py-3">Effective</th>
                <th scope="col" className="px-4 py-3">Target</th>
                <th scope="col" className="px-4 py-3">Gap</th>
                <th scope="col" className="px-4 py-3">Action / Diagnostic</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {summary.items.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                    No role benchmarks configured for {subject.designation} ({subject.cadre}).
                  </td>
                </tr>
              ) : (
                summary.items.map((item) => (
                  <tr key={item.benchmarkId} className="hover:bg-slate-50">
                    <td className="whitespace-nowrap px-4 py-3">
                      <span
                        className={`inline-flex rounded border px-2 py-0.5 text-[11px] font-semibold ${
                          PRIORITY_STYLES[item.priority] ?? ""
                        }`}
                      >
                        {item.priority}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900">
                        <span className="mr-1.5 font-mono text-xs text-slate-600">
                          {item.competencyCode}
                        </span>
                        {locale === "hi" ? item.competencyNameHi : item.competencyNameEn}
                      </p>
                      {item.diagnosticReason && (
                        <p className="mt-0.5 text-xs text-amber-800">{item.diagnosticReason}</p>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-700">
                      {LENS_LABELS[item.kind]}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-slate-800">
                      {item.effectiveLevel !== null ? `L${item.effectiveLevel}` : "—"} (
                      {Math.round(item.confidence * 100)}%)
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-xs font-semibold text-slate-900">
                      L{item.targetLevel}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-xs font-bold text-slate-900">
                      {item.gapLevels > 0 ? `-${item.gapLevels}` : "0"}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      {item.competencyCode && subject.id === session.id ? (
                        <Link
                          href={`/diagnostics/${encodeURIComponent(item.competencyCode)}`}
                          className={`inline-flex rounded px-2.5 py-1 text-xs font-semibold ${
                            item.needsDiagnostic
                              ? "bg-blue-900 text-white hover:bg-blue-950"
                              : "border border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
                          }`}
                        >
                          {item.needsDiagnostic ? "Take Diagnostic" : "Re-verify"}
                        </Link>
                      ) : (
                        <span className="text-xs text-slate-500">
                          {item.needsDiagnostic ? "Diagnostic recommended" : "—"}
                        </span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </AppShell>
  );
}
