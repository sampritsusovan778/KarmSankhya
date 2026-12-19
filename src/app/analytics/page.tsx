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

export default async function AnalyticsPage() {
  const session = await getCurrentSession();
  if (!session) redirect("/login");

  const locale = await getActiveLocale(session.preferredLang);
  const m = MESSAGES[locale];

  const [learner, trainer, admin] = await Promise.all([
    getLearnerDashboardData(session),
    session.role === "TRAINER" || session.role === "ADMIN"
      ? getTrainerDashboardData(session)
      : Promise.resolve(null),
    session.role === "ADMIN" ? getAdminDashboardData(session) : Promise.resolve(null),
  ]);

  return (
    <AppShell user={session} locale={locale} activePath="/analytics">
      <div className="space-y-8">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            {m.headingAnalytics}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Live PostgreSQL metrics scoped to {session.role} ({session.divisionCode} ·{" "}
            {session.cadre}).
          </p>
        </div>

        <section className="space-y-3" aria-labelledby="learner-heading">
          <h2 id="learner-heading" className="text-lg font-semibold text-slate-900">
            Learner Readiness Summary
          </h2>
          <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div className="rounded-lg border border-slate-200 bg-white p-4">
              <dt className="text-xs font-semibold uppercase text-slate-500">Readiness</dt>
              <dd className="mt-1 text-2xl font-bold text-slate-900">
                {learner.readinessPercent}%
              </dd>
            </div>
            <div className="rounded-lg border border-slate-200 bg-white p-4">
              <dt className="text-xs font-semibold uppercase text-slate-500">Benchmarks Met</dt>
              <dd className="mt-1 text-2xl font-bold text-emerald-800">
                {learner.metCount} / {learner.totalBenchmarks}
              </dd>
            </div>
            <div className="rounded-lg border border-slate-200 bg-white p-4">
              <dt className="text-xs font-semibold uppercase text-slate-500">Critical Gaps</dt>
              <dd className="mt-1 text-2xl font-bold text-red-800">{learner.criticalGaps}</dd>
            </div>
            <div className="rounded-lg border border-slate-200 bg-white p-4">
              <dt className="text-xs font-semibold uppercase text-slate-500">IDP Progress</dt>
              <dd className="mt-1 text-2xl font-bold text-blue-900">
                {learner.idpCompleted} / {learner.idpTotal}
              </dd>
            </div>
          </dl>
        </section>

        {trainer && (
          <section className="space-y-4" aria-labelledby="trainer-heading">
            <h2 id="trainer-heading" className="text-lg font-semibold text-slate-900">
              Trainer Operations &amp; Question Bank Governance
            </h2>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div className="rounded-lg border border-slate-200 bg-white p-4">
                <h3 className="text-xs font-semibold uppercase text-slate-500">
                  Materials by Status
                </h3>
                <ul className="mt-2 space-y-1 text-sm">
                  {trainer.materialsByStatus.map((m) => (
                    <li key={m.status} className="flex justify-between">
                      <span>{m.status}</span>
                      <span className="font-mono font-bold">{m.count}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="rounded-lg border border-slate-200 bg-white p-4">
                <h3 className="text-xs font-semibold uppercase text-slate-500">
                  MCQ Bank by Lifecycle State
                </h3>
                <ul className="mt-2 space-y-1 text-sm">
                  {trainer.questionsByStatus.map((q) => (
                    <li key={q.status} className="flex justify-between">
                      <span>{q.status}</span>
                      <span className="font-mono font-bold">{q.count}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="rounded-lg border border-slate-200 bg-white p-4">
                <h3 className="text-xs font-semibold uppercase text-slate-500">
                  Item Telemetry Health
                </h3>
                <ul className="mt-2 space-y-1 text-xs">
                  {Object.entries(trainer.telemetryHealthSummary).map(([label, count]) => (
                    <li key={label} className="flex justify-between">
                      <span className="font-mono">{label}</span>
                      <span className="font-mono font-bold">{count}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
                <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
                  <thead className="bg-slate-50 font-semibold uppercase tracking-wide text-slate-600">
                    <tr>
                      <th scope="col" className="px-4 py-2.5">Ingestion Job</th>
                      <th scope="col" className="px-4 py-2.5">Status</th>
                      <th scope="col" className="px-4 py-2.5">Attempts</th>
                      <th scope="col" className="px-4 py-2.5">Created</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {trainer.recentJobs.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="px-4 py-4 text-center text-slate-500">
                          No material ingestion jobs queued yet.
                        </td>
                      </tr>
                    ) : (
                      trainer.recentJobs.map((j) => (
                        <tr key={j.id}>
                          <td className="px-4 py-2 font-mono font-semibold">{j.jobType}</td>
                          <td className="px-4 py-2 font-mono">{j.status}</td>
                          <td className="px-4 py-2 font-mono">{j.attempts}</td>
                          <td className="px-4 py-2 font-mono text-slate-600">
                            {j.createdAt.slice(0, 10)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
                <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
                  <thead className="bg-slate-50 font-semibold uppercase tracking-wide text-slate-600">
                    <tr>
                      <th scope="col" className="px-4 py-2.5">Cohort Weak Competency</th>
                      <th scope="col" className="px-4 py-2.5">Attempts</th>
                      <th scope="col" className="px-4 py-2.5">Avg Score</th>
                      <th scope="col" className="px-4 py-2.5">Fail Rate</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {trainer.weakCompetencies.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="px-4 py-4 text-center text-slate-500">
                          No diagnostic attempts recorded yet.
                        </td>
                      </tr>
                    ) : (
                      trainer.weakCompetencies.map((wc) => (
                        <tr key={wc.code}>
                          <td className="px-4 py-2">
                            <span className="font-mono font-semibold">{wc.code}</span> {wc.nameEn}
                          </td>
                          <td className="px-4 py-2 font-mono">{wc.attempts}</td>
                          <td className="px-4 py-2 font-mono font-bold">{wc.avgScorePercent}%</td>
                          <td className="px-4 py-2 font-mono text-red-800">
                            {wc.failureRatePercent}%
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        )}

        {admin && (
          <section className="space-y-6" aria-labelledby="admin-heading">
            <h2 id="admin-heading" className="text-lg font-semibold text-slate-900">
              Admin Workforce Intelligence (Cross-Division)
            </h2>

            <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              <div className="rounded-lg border border-slate-200 bg-white p-4">
                <dt className="text-xs font-semibold uppercase text-slate-500">Active Officials</dt>
                <dd className="mt-1 text-2xl font-bold text-slate-900">{admin.totalOfficials}</dd>
              </div>
              <div className="rounded-lg border border-slate-200 bg-white p-4">
                <dt className="text-xs font-semibold uppercase text-slate-500">Ledger Entries</dt>
                <dd className="mt-1 text-2xl font-bold text-slate-900">{admin.totalEvidenceRows}</dd>
              </div>
              <div className="rounded-lg border border-slate-200 bg-white p-4">
                <dt className="text-xs font-semibold uppercase text-slate-500">Pre/Post Lift</dt>
                <dd className="mt-1 text-2xl font-bold text-emerald-800">
                  {admin.lift.avgLiftLevels >= 0 ? "+" : ""}
                  {admin.lift.avgLiftLevels}L
                </dd>
                <dd className="text-[11px] text-slate-500">
                  {admin.lift.pairedObservations} paired observation(s)
                </dd>
              </div>
              <div className="rounded-lg border border-slate-200 bg-white p-4">
                <dt className="text-xs font-semibold uppercase text-slate-500">Baseline → Post</dt>
                <dd className="mt-1 text-lg font-bold font-mono text-slate-900">
                  L{admin.lift.avgBaselineLevel} → L{admin.lift.avgPostLevel}
                </dd>
              </div>
            </dl>

            <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
              <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-600">
                  <tr>
                    <th scope="col" className="px-4 py-3">Division</th>
                    <th scope="col" className="px-4 py-3">Domain</th>
                    <th scope="col" className="px-4 py-3">Avg Level</th>
                    <th scope="col" className="px-4 py-3">Samples</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {admin.heatmap.map((cell) => (
                    <tr key={`${cell.divisionCode}-${cell.domain}`}>
                      <td className="px-4 py-2.5 font-mono font-semibold">{cell.divisionCode}</td>
                      <td className="px-4 py-2.5">{cell.domain}</td>
                      <td className="px-4 py-2.5 font-mono font-bold">L{cell.avgLevel}</td>
                      <td className="px-4 py-2.5 font-mono text-slate-600">{cell.sampleCount}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
              <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-600">
                  <tr>
                    <th scope="col" className="px-4 py-3">TPAC Batch</th>
                    <th scope="col" className="px-4 py-3">Competency</th>
                    <th scope="col" className="px-4 py-3">Open Seats</th>
                    <th scope="col" className="px-4 py-3">Gap Demand</th>
                    <th scope="col" className="px-4 py-3">Shortfall</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {admin.tpacForecast.map((row) => (
                    <tr key={row.batchCode}>
                      <td className="px-4 py-2.5">
                        <p className="font-mono text-xs font-semibold">{row.batchCode}</p>
                        <p className="text-xs text-slate-600">{row.courseTitle}</p>
                      </td>
                      <td className="px-4 py-2.5 font-mono text-xs">{row.competencyCode}</td>
                      <td className="px-4 py-2.5 font-mono">{row.openSeats} / {row.seatCapacity}</td>
                      <td className="px-4 py-2.5 font-mono">{row.estimatedDemand}</td>
                      <td className="px-4 py-2.5 font-mono font-bold text-red-800">{row.shortfall}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </div>
    </AppShell>
  );
}
