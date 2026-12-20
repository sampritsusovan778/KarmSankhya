import Link from "next/link";
import { redirect } from "next/navigation";
import { evaluateAccess } from "@/lib/auth/rbac";
import { getCurrentSession } from "@/lib/auth/session";
import { MESSAGES } from "@/lib/i18n/messages";
import { getActiveLocale } from "@/lib/i18n/server";
import { listSyncHistory } from "@/modules/catalog-igot";
import { AppShell } from "@/components/app-shell";
import { JobRetryButton } from "@/components/job-retry-button";
import { SyncConsoleActions } from "@/components/sync-console-actions";

export default async function CatalogSyncConsolePage() {
  const session = await getCurrentSession();
  if (!session) redirect("/login");

  const locale = await getActiveLocale(session.preferredLang);
  const m = MESSAGES[locale];

  if (!evaluateAccess(session, "catalog:manage").allowed) {
    return (
      <AppShell user={session} locale={locale} activePath="/catalog/sync">
        <div role="alert" className="rounded-lg border border-amber-300 bg-amber-50 p-6 text-sm font-medium text-amber-900">
          {m.accessDenied}
        </div>
      </AppShell>
    );
  }

  const { runs, jobs } = await listSyncHistory(session);

  return (
    <AppShell user={session} locale={locale} activePath="/catalog/sync">
      <div className="space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              {m.headingSyncConsole}
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Monitor Sunbird/iGOT webhook sync logs and execute pending PostgreSQL JobQueue
              reconciliation and embedding jobs.
            </p>
          </div>
          <Link
            href="/catalog"
            className="rounded border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100"
          >
            {m.navCatalog}
          </Link>
        </div>

        <SyncConsoleActions />

        <section className="space-y-2">
          <h2 className="text-base font-semibold text-slate-900">
            JobQueue (catalog-reconciliation &amp; material-ingestion)
          </h2>
          <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
            <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
              <thead className="bg-slate-50 font-semibold uppercase tracking-wide text-slate-600">
                <tr>
                  <th scope="col" className="px-4 py-3">Queue</th>
                  <th scope="col" className="px-4 py-3">Type</th>
                  <th scope="col" className="px-4 py-3">Status</th>
                  <th scope="col" className="px-4 py-3">Attempts</th>
                  <th scope="col" className="px-4 py-3">Last Error / Payload</th>
                  <th scope="col" className="px-4 py-3">Created</th>
                  <th scope="col" className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {jobs.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-6 text-center text-slate-500">
                      No queued jobs yet.
                    </td>
                  </tr>
                ) : (
                  jobs.map((job) => (
                    <tr key={job.id} className="align-top">
                      <td className="px-4 py-2.5 font-mono">{job.queueName}</td>
                      <td className="px-4 py-2.5 font-mono font-semibold">{job.jobType}</td>
                      <td className="px-4 py-2.5">
                        <span
                          className={`rounded px-2 py-0.5 font-mono font-semibold ${
                            job.status === "DEAD_LETTER" || job.status === "FAILED"
                              ? "bg-red-50 text-red-800"
                              : job.status === "COMPLETED"
                                ? "bg-emerald-50 text-emerald-900"
                                : "bg-slate-100 text-slate-800"
                          }`}
                        >
                          {job.status}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 font-mono">
                        {job.attempts} / {job.maxAttempts}
                      </td>
                      <td className="max-w-xs px-4 py-2.5">
                        <p className={job.lastError ? "text-red-700" : "text-slate-500"}>
                          {job.lastError ?? "—"}
                        </p>
                        <details className="mt-1">
                          <summary className="cursor-pointer text-[10px] font-medium text-blue-900 hover:underline">
                            Payload preview
                          </summary>
                          <pre className="mt-1 max-w-xs overflow-x-auto rounded border border-slate-200 bg-slate-50 p-1.5 font-mono text-[10px] text-slate-700">
                            {JSON.stringify(job.payload, null, 2)}
                          </pre>
                        </details>
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 font-mono text-slate-600">
                        {job.createdAt.toISOString()}
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        {(job.status === "FAILED" || job.status === "DEAD_LETTER") ? (
                          <JobRetryButton jobId={job.id} />
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-semibold text-slate-900">SyncRunLog History</h2>
          <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
            <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
              <thead className="bg-slate-50 font-semibold uppercase tracking-wide text-slate-600">
                <tr>
                  <th scope="col" className="px-4 py-3">Source</th>
                  <th scope="col" className="px-4 py-3">Status</th>
                  <th scope="col" className="px-4 py-3">Received</th>
                  <th scope="col" className="px-4 py-3">Upserted</th>
                  <th scope="col" className="px-4 py-3">Idempotency Key</th>
                  <th scope="col" className="px-4 py-3">Started</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {runs.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-6 text-center text-slate-500">
                      No sync runs recorded yet.
                    </td>
                  </tr>
                ) : (
                  runs.map((run) => (
                    <tr key={run.id}>
                      <td className="px-4 py-2.5 font-mono font-semibold">{run.source}</td>
                      <td className="px-4 py-2.5 font-mono">{run.status}</td>
                      <td className="px-4 py-2.5 font-mono">{run.itemsReceived}</td>
                      <td className="px-4 py-2.5 font-mono">{run.itemsUpserted}</td>
                      <td className="px-4 py-2.5 font-mono text-slate-600">
                        {run.idempotencyKey ?? "—"}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 font-mono text-slate-600">
                        {run.startedAt.toISOString()}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </AppShell>
  );
}
