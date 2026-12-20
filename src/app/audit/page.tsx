import { redirect } from "next/navigation";
import { getCurrentSession } from "@/lib/auth/session";
import { evaluateAccess } from "@/lib/auth/rbac";
import { MESSAGES } from "@/lib/i18n/messages";
import { getActiveLocale } from "@/lib/i18n/server";
import {
  listDivisionsForAdmin,
  listRecentAuditLogs,
} from "@/modules/identity";
import { AppShell } from "@/components/app-shell";
import { AuditFilterBar } from "@/components/audit-filter-bar";

export default async function AuditPage({
  searchParams,
}: {
  searchParams: Promise<{
    action?: string;
    actorRole?: string;
    divisionId?: string;
    entityType?: string;
    q?: string;
    from?: string;
    to?: string;
  }>;
}) {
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
        <div
          role="alert"
          className="rounded-xl border border-amber-300 bg-amber-50 p-6 text-sm font-medium text-amber-900"
        >
          {m.accessDenied}
        </div>
      </AppShell>
    );
  }

  const params = await searchParams;
  const actorRole =
    params.actorRole === "OFFICIAL" ||
    params.actorRole === "TRAINER" ||
    params.actorRole === "ADMIN"
      ? params.actorRole
      : undefined;

  const [events, divisions] = await Promise.all([
    listRecentAuditLogs(session, {
      action: params.action || undefined,
      actorRole,
      divisionId: params.divisionId || undefined,
      entityType: params.entityType || undefined,
      q: params.q || undefined,
      from: params.from || undefined,
      to: params.to || undefined,
      limit: 250,
    }),
    listDivisionsForAdmin(session),
  ]);

  return (
    <AppShell user={session} locale={locale} activePath="/audit">
      <div className="space-y-4">
        <div>
          <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[#FF5A1F]">
            Compliance · Append-Only Log
          </p>
          <h1 className="mt-1 font-serif text-3xl font-normal tracking-tight text-[#0F1115]">
            {m.navAudit}
          </h1>
          <p className="mt-1 text-sm text-[#646B75]">
            Append-only immutable record of authentication, access-control, override, and
            governance events ({events.length} shown).
          </p>
        </div>

        <AuditFilterBar
          initial={{
            action: params.action ?? "",
            actorRole: params.actorRole ?? "",
            divisionId: params.divisionId ?? "",
            entityType: params.entityType ?? "",
            q: params.q ?? "",
            from: params.from ?? "",
            to: params.to ?? "",
          }}
          divisions={divisions.map((d) => ({ id: d.id, code: d.code }))}
        />

        <div className="overflow-x-auto rounded-2xl border border-[#D7DCE2] bg-white">
          <table className="min-w-full divide-y divide-[#E2E6EC] text-left text-xs">
            <thead className="sticky top-0 bg-[#F7F8FA] font-mono text-[10px] font-semibold uppercase tracking-wider text-[#646B75]">
              <tr>
                <th scope="col" className="px-4 py-3">Timestamp</th>
                <th scope="col" className="px-4 py-3">Action</th>
                <th scope="col" className="px-4 py-3">Actor</th>
                <th scope="col" className="px-4 py-3">Role</th>
                <th scope="col" className="px-4 py-3">Entity</th>
                <th scope="col" className="px-4 py-3">Reason &amp; Metadata</th>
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
                  <tr key={ev.id} className="align-top hover:bg-slate-50">
                    <td className="whitespace-nowrap px-4 py-2.5 font-mono text-slate-600">
                      {ev.occurredAt.toISOString().slice(0, 19).replace("T", " ")} UTC
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5">
                      <span className="rounded bg-slate-100 px-2 py-0.5 font-mono font-semibold text-slate-800">
                        {ev.action}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-slate-800">
                      {ev.actorEmail ?? "—"}
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-slate-600">
                      {ev.actorRole ?? "—"}
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 font-mono text-slate-600">
                      {ev.entityType}
                      {ev.entityId ? `:${ev.entityId}` : ""}
                    </td>
                    <td className="px-4 py-2.5 text-slate-700">
                      <p>{ev.reason ?? "—"}</p>
                      {ev.metadata !== null && ev.metadata !== undefined && (
                        <details className="mt-1">
                          <summary className="cursor-pointer text-[11px] font-medium text-blue-900 hover:underline">
                            Inspect metadata
                          </summary>
                          <pre className="mt-1 max-w-md overflow-x-auto rounded border border-slate-200 bg-slate-50 p-2 font-mono text-[10px] text-slate-800">
                            {JSON.stringify(ev.metadata, null, 2)}
                          </pre>
                        </details>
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
