import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentSession } from "@/lib/auth/session";
import { MESSAGES } from "@/lib/i18n/messages";
import { getActiveLocale } from "@/lib/i18n/server";
import {
  getAdminDashboardData,
  getLearnerDashboardData,
  getTrainerDashboardData,
} from "@/modules/analytics";
import { AppShell } from "@/components/app-shell";

export default async function DashboardPage() {
  const session = await getCurrentSession();
  if (!session) {
    redirect("/login");
  }

  const locale = await getActiveLocale(session.preferredLang);
  const m = MESSAGES[locale];

  const [learner, trainer, admin] = await Promise.all([
    getLearnerDashboardData(session),
    session.role === "TRAINER" || session.role === "ADMIN"
      ? getTrainerDashboardData(session)
      : Promise.resolve(null),
    session.role === "ADMIN" ? getAdminDashboardData(session) : Promise.resolve(null),
  ]);

  const draftQuestions =
    trainer?.questionsByStatus.find((q) => q.status === "DRAFT")?.count ?? 0;
  const activeQuestions =
    trainer?.questionsByStatus.find((q) => q.status === "ACTIVE")?.count ?? 0;

  return (
    <AppShell user={session} locale={locale} activePath="/dashboard">
      <div className="space-y-8">
        <section className="rounded-lg border border-slate-200 bg-white p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                {m.welcome},{" "}
                {locale === "hi" && session.fullNameHi ? session.fullNameHi : session.fullName}
              </h1>
              <p className="mt-1 text-sm text-slate-600">
                {session.designation} · {session.cadre} ·{" "}
                {locale === "hi" ? session.divisionNameHi : session.divisionNameEn} (
                {session.divisionCode})
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link
                href="/gaps"
                className="rounded-md bg-blue-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-950"
              >
                {m.actionReviewGaps}
              </Link>
              <Link
                href="/idp"
                className="rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100"
              >
                {m.actionOpenIdp}
              </Link>
            </div>
          </div>

          <dl className="mt-6 grid grid-cols-2 gap-4 border-t border-slate-100 pt-5 sm:grid-cols-4">
            <div className="rounded-md bg-slate-50 p-3">
              <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Readiness
              </dt>
              <dd className="mt-1 text-2xl font-bold text-slate-900">
                {learner.readinessPercent}%
              </dd>
            </div>
            <div className="rounded-md bg-slate-50 p-3">
              <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Benchmarks Met
              </dt>
              <dd className="mt-1 text-2xl font-bold text-emerald-800">
                {learner.metCount} / {learner.totalBenchmarks}
              </dd>
            </div>
            <div className="rounded-md bg-slate-50 p-3">
              <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Critical Gaps
              </dt>
              <dd className="mt-1 text-2xl font-bold text-red-800">
                {learner.criticalGaps}
              </dd>
            </div>
            <div className="rounded-md bg-slate-50 p-3">
              <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                IDP Completed
              </dt>
              <dd className="mt-1 text-2xl font-bold text-blue-900">
                {learner.idpCompleted} / {learner.idpTotal}
              </dd>
            </div>
          </dl>
        </section>

        <section aria-labelledby="quick-actions-heading" className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <h2 id="quick-actions-heading" className="sr-only">
            Role Quick Actions
          </h2>

          <Link
            href="/competencies"
            className="rounded-lg border border-slate-200 bg-white p-5 hover:border-blue-700"
          >
            <p className="text-xs font-semibold uppercase tracking-wide text-blue-900">
              Ledger
            </p>
            <h3 className="mt-1 text-base font-bold text-slate-900">
              Competency Matrix
            </h3>
            <p className="mt-1 text-xs text-slate-600">
              Inspect verified L1–L5 proficiency levels, validity windows, and evidence history.
            </p>
          </Link>

          <Link
            href="/assessments"
            className="rounded-lg border border-slate-200 bg-white p-5 hover:border-blue-700"
          >
            <p className="text-xs font-semibold uppercase tracking-wide text-blue-900">
              Assessments
            </p>
            <h3 className="mt-1 text-base font-bold text-slate-900">
              Governed Exams &amp; Materials
            </h3>
            <p className="mt-1 text-xs text-slate-600">
              {trainer
                ? `${draftQuestions} DRAFT awaiting SME review · ${activeQuestions} ACTIVE live.`
                : "Take SME-approved competency assessments with citation-linked explanations."}
            </p>
          </Link>

          <Link
            href={admin ? "/analytics" : "/copilot"}
            className="rounded-lg border border-slate-200 bg-white p-5 hover:border-blue-700"
          >
            <p className="text-xs font-semibold uppercase tracking-wide text-blue-900">
              {admin ? "Governance" : "Study Aid"}
            </p>
            <h3 className="mt-1 text-base font-bold text-slate-900">
              {admin ? "Workforce Readiness Analytics" : "Scoped RAG Study Copilot"}
            </h3>
            <p className="mt-1 text-xs text-slate-600">
              {admin
                ? `${admin.totalOfficials} active officials · ${admin.totalEvidenceRows} ledger entries · +${admin.lift.avgLiftLevels}L lift.`
                : "Ask questions strictly grounded in approved MoSPI and NSSTA training materials."}
            </p>
          </Link>
        </section>

        {learner.diagnosticAttempts.length > 0 && (
          <section className="rounded-lg border border-slate-200 bg-white p-5">
            <h2 className="text-sm font-bold text-slate-900">Recent Diagnostic History</h2>
            <ul className="mt-3 divide-y divide-slate-100 text-sm">
              {learner.diagnosticAttempts.map((attempt) => (
                <li key={attempt.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                  <span className="font-mono text-xs font-semibold text-slate-800">
                    {attempt.competencyCode}
                  </span>
                  <span className="text-xs text-slate-600">{attempt.submittedAt.slice(0, 10)}</span>
                  <span className="font-mono text-xs font-bold text-emerald-800">
                    L{attempt.derivedLevel} ({attempt.scorePercent}%)
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </AppShell>
  );
}
