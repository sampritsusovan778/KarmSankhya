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
          <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[#FF5A1F]">
            HRMS Integration · Dry-Run Verified
          </p>
          <h1 className="mt-1 font-serif text-3xl font-normal tracking-tight text-[#0F1115]">
            HRMS Bulk Profile Import (CSV / JSON)
          </h1>
          <p className="mt-1 text-sm text-[#646B75]">
            Validate rows with a dry-run preview before committing official profiles and baseline
            ledger evidence.
          </p>
        </div>

        <nav
          aria-label="Competency governance tabs"
          className="flex flex-wrap gap-1 border-b border-[#D7DCE2]"
        >
          <Link
            href="/competencies"
            className="border-b-2 border-transparent px-4 py-2 text-xs font-medium text-[#646B75] hover:text-[#0F1115]"
          >
            Competency Matrix
          </Link>
          <Link
            href="/competencies/benchmarks"
            className="border-b-2 border-transparent px-4 py-2 text-xs font-medium text-[#646B75] hover:text-[#0F1115]"
          >
            Role Benchmarks
          </Link>
          <Link
            href="/competencies/import"
            aria-current="page"
            className="border-b-2 border-[#FF5A1F] px-4 py-2 text-xs font-semibold text-[#0F1115]"
          >
            HRMS Import
          </Link>
        </nav>

        <HrmsImportPanel />
      </div>
    </AppShell>
  );
}
