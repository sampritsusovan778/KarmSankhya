import { redirect } from "next/navigation";
import { getCurrentSession } from "@/lib/auth/session";
import { evaluateAccess } from "@/lib/auth/rbac";
import { MESSAGES } from "@/lib/i18n/messages";
import { getActiveLocale } from "@/lib/i18n/server";
import { listRecentAuditLogs } from "@/modules/identity";
import { AppShell } from "@/components/app-shell";

export default async function AuditPage() {
  const session = await getCurrentSession();
  if (!session) {
    redirect("/login");
  }

  const locale = await getActiveLocale(session.preferredLang);
  const m = MESSAGES[locale];
  const decision = evaluateAccess(session, "audit:read");

  if (!decision.allowed) {
    return (
      <AppShell user={session} locale={locale} activePath="/audit">
        <div role="alert" className="rounded-xl border border-amber-300 bg-amber-50 p-6 text-sm font-medium text-amber-900">
          {m.accessDenied}
        </div>
      </AppShell>
    );
  }

  const events = await listRecentAuditLogs(session, 100);

  return (
    <AppShell user={session} locale={locale} activePath="/audit">
      <div className="space-y-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">{m.navAudit}</h1>
          <p className="mt-1 text-sm text-slate-600">
            Append-only immutable record of authentication, access-control, override, and governance events.
          </p>
        </div>

        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-600">
              <tr>
                <th scope="col" className="px-4 py-3">Timestamp</th>
                <th scope="col" className="px-4 py-3">Action</th>
                <th scope="col" className="px-4 py-3">Actor</th>
                <th scope="col" className="px-4 py-3">Role</th>
                <th scope="col" className="px-4 py-3">Entity</th>
                <th scope="col" className="px-4 py-3">Reason</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {events.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                    {m.auditEmpty}
                  </td>
                </tr>
              ) : (
                events.map((ev) => (
                  <tr key={ev.id} className="hover:bg-slate-50">
                    <td className="whitespace-nowrap px-4 py-2.5 font-mono text-xs text-slate-600">
                      {ev.occurredAt.toISOString()}
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5">
                      <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-slate-800">
                        {ev.action}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-slate-800">{ev.actorEmail ?? "—"}</td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-slate-600">{ev.actorRole ?? "—"}</td>
                    <td className="whitespace-nowrap px-4 py-2.5 font-mono text-xs text-slate-600">
                      {ev.entityType}
                      {ev.entityId ? `:${ev.entityId}` : ""}
                    </td>
                    <td className="px-4 py-2.5 text-slate-600">{ev.reason ?? "—"}</td>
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
