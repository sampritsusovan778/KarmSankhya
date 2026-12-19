import Link from "next/link";
import { redirect } from "next/navigation";
import { evaluateAccess } from "@/lib/auth/rbac";
import { getCurrentSession } from "@/lib/auth/session";
import { MESSAGES } from "@/lib/i18n/messages";
import { getActiveLocale } from "@/lib/i18n/server";
import { listSyncHistory } from "@/modules/catalog-igot";
import { AppShell } from "@/components/app-shell";
import { SyncConsoleActions } from "@/components/sync-console-actions";

export default async function CatalogSyncConsolePage() {
  const session = await getCurrentSession();
  if (!session) redirect("/login");

  const locale = await getActiveLocale(session.preferredLang);
  const m = MESSAGES[locale];

  if (!evaluateAccess(session, "catalog:manage").allowed) {
    return (
      <AppShell user={session} locale={locale} activePath="/catalog">
        <div role="alert" className="rounded-lg border border-amber-300 bg-amber-50 p-6 text-sm font-medium text-amber-900">
          {m.accessDenied}
        </div>
      </AppShell>
    );
  }

  const { runs, jobs } = await listSyncHistory(session);

  return (
    <AppShell user={session} locale={locale} activePath="/catalog">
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
                  <th scope="col" className="px-4 py-3">Last Error</th>
                  <th scope="col" className="px-4 py-3">Created</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {jobs.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-6 text-center text-slate-500">
                      No queued jobs yet.
                    </td>
                  </tr>
                ) : (
                  jobs.map((job) => (
                    <tr key={job.id}>
                      <td className="px-4 py-2.5 font-mono">{job.queueName}</td>
                      <td className="px-4 py-2.5 font-mono font-semibold">{job.jobType}</td>
                      <td className="px-4 py-2.5">
                        <span className="rounded bg-slate-100 px-2 py-0.5 font-mono font-semibold text-slate-800">
                          {job.status}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 font-mono">
                        {job.attempts} / {job.maxAttempts}
                      </td>
                      <td className="max-w-xs truncate px-4 py-2.5 text-red-700">
                        {job.lastError ?? "—"}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 font-mono text-slate-600">
                        {job.createdAt.toISOString()}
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
