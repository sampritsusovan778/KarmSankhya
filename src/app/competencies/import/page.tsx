import Link from "next/link";
import { redirect } from "next/navigation";
import { evaluateAccess } from "@/lib/auth/rbac";
import { getCurrentSession } from "@/lib/auth/session";
import { MESSAGES } from "@/lib/i18n/messages";
import { getActiveLocale } from "@/lib/i18n/server";
import { AppShell } from "@/components/app-shell";
import { HrmsImportPanel } from "@/components/hrms-import-panel";

export default async function HrmsImportPage() {
  const session = await getCurrentSession();
  if (!session) redirect("/login");

  const locale = await getActiveLocale(session.preferredLang);
  const m = MESSAGES[locale];

  if (!evaluateAccess(session, "users:manage").allowed) {
    return (
      <AppShell user={session} locale={locale} activePath="/competencies/import">
        <div
          role="alert"
          className="rounded-lg border border-amber-300 bg-amber-50 p-6 text-sm font-medium text-amber-900"
        >
          {m.accessDenied}
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell user={session} locale={locale} activePath="/competencies/import">
      <div className="space-y-5">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            HRMS Bulk Profile Import (CSV / JSON)
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Validate rows with a dry-run preview before committing official profiles and baseline
            ledger evidence.
          </p>
        </div>

        <nav
          aria-label="Competency governance tabs"
          className="flex flex-wrap gap-1 border-b border-slate-200"
        >
          <Link
            href="/competencies"
            className="border-b-2 border-transparent px-4 py-2 text-sm font-medium text-slate-600 hover:text-slate-900"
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
            aria-current="page"
            className="border-b-2 border-blue-900 px-4 py-2 text-sm font-semibold text-blue-900"
          >
            HRMS Import
          </Link>
        </nav>

        <HrmsImportPanel />
      </div>
    </AppShell>
  );
}
