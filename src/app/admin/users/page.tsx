import { redirect } from "next/navigation";
import { evaluateAccess } from "@/lib/auth/rbac";
import { getCurrentSession } from "@/lib/auth/session";
import { MESSAGES } from "@/lib/i18n/messages";
import { getActiveLocale } from "@/lib/i18n/server";
import { listDivisionsForAdmin, listUsersForAdmin } from "@/modules/identity";
import { AppShell } from "@/components/app-shell";
import { AdminUsersPanel } from "@/components/admin-users-panel";

export default async function AdminUsersPage() {
  const session = await getCurrentSession();
  if (!session) redirect("/login");

  const locale = await getActiveLocale(session.preferredLang);
  const m = MESSAGES[locale];

  if (!evaluateAccess(session, "users:manage").allowed) {
    return (
      <AppShell user={session} locale={locale} activePath="/admin/users">
        <div
          role="alert"
          className="rounded-lg border border-amber-300 bg-amber-50 p-6 text-sm font-medium text-amber-900"
        >
          {m.accessDenied}
        </div>
      </AppShell>
    );
  }

  const [users, divisions] = await Promise.all([
    listUsersForAdmin(session),
    listDivisionsForAdmin(session),
  ]);

  return (
    <AppShell user={session} locale={locale} activePath="/admin/users">
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Workforce Directory &amp; Role Governance
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Manage officials, trainers, division/cadre scopes, and account status. Every change
            writes an immutable audit record and revokes active sessions on privilege changes.
          </p>
        </div>

        <AdminUsersPanel
          users={users}
          divisions={divisions}
          currentAdminId={session.id}
        />
      </div>
    </AppShell>
  );
}
