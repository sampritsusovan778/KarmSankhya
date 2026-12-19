import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentSession } from "@/lib/auth/session";
import { getActiveLocale } from "@/lib/i18n/server";
import { getActiveIdpPlan } from "@/modules/catalog-igot";
import { AppShell } from "@/components/app-shell";
import { IdpPanel } from "@/components/idp-panel";

export default async function IdpPage() {
  const session = await getCurrentSession();
  if (!session) redirect("/login");

  const locale = await getActiveLocale(session.preferredLang);
  const plan = await getActiveIdpPlan(session);

  return (
    <AppShell user={session} locale={locale} activePath="/idp">
      <div className="space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Individual Development Plan (IDP)
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Prerequisite-aware, weekly-hour-budgeted pathway generated directly from your
              verified competency gaps. Completing any course appends{" "}
              <code className="font-mono text-xs">COURSE_COMPLETION</code> evidence to your ledger.
            </p>
          </div>
          <Link
            href="/catalog"
            className="rounded border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100"
          >
            Browse Catalog
          </Link>
        </div>

        <IdpPanel
          initialPlan={plan}
          canVerifyCompletion={session.role === "TRAINER" || session.role === "ADMIN"}
        />
      </div>
    </AppShell>
  );
}
