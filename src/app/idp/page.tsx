import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentSession } from "@/lib/auth/session";
import { MESSAGES } from "@/lib/i18n/messages";
import { getActiveLocale } from "@/lib/i18n/server";
import { listOfficialsForSelect } from "@/modules/competency";
import { getActiveIdpPlan } from "@/modules/catalog-igot";
import { AppShell } from "@/components/app-shell";
import { IdpPanel } from "@/components/idp-panel";

export default async function IdpPage({
  searchParams,
}: {
  searchParams: Promise<{ userId?: string }>;
}) {
  const session = await getCurrentSession();
  if (!session) redirect("/login");

  const locale = await getActiveLocale(session.preferredLang);
  const m = MESSAGES[locale];
  const params = await searchParams;
  const isStaff = session.role === "TRAINER" || session.role === "ADMIN";
  const officials = isStaff ? await listOfficialsForSelect(session) : [];
  const defaultTrainee =
    session.role === "TRAINER"
      ? officials.find((o) => o.role === "OFFICIAL") ?? officials[0]
      : undefined;
  const targetUserId = isStaff
    ? (params.userId ?? defaultTrainee?.id ?? session.id)
    : session.id;

  const plan = await getActiveIdpPlan(session, targetUserId);

  const subject = officials.find((o) => o.id === targetUserId);
  const isSelf = targetUserId === session.id;

  return (
    <AppShell user={session} locale={locale} activePath="/idp">
      <div className="space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              {m.headingIdp}
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              {subject && !isSelf
                ? `Inspecting IDP for ${subject.fullName} (${subject.division.code} · ${subject.cadre}). `
                : ""}
              Prerequisite-aware, weekly-hour-budgeted pathway generated directly from verified
              competency gaps.
            </p>
          </div>
          <Link
            href="/catalog"
            className="rounded border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100"
          >
            {m.navCatalog}
          </Link>
        </div>

        {isStaff && officials.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 rounded-lg border border-slate-200 bg-white p-3">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-600">
              Inspect Official:
            </span>
            {officials.map((o) => (
              <Link
                key={o.id}
                href={`/idp?userId=${encodeURIComponent(o.id)}`}
                className={`rounded px-2.5 py-1 text-xs font-medium ${
                  o.id === targetUserId
                    ? "bg-blue-900 text-white"
                    : "border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                }`}
              >
                {o.fullName} ({o.division.code})
              </Link>
            ))}
          </div>
        )}

        <IdpPanel
          initialPlan={plan}
          canVerifyCompletion={isStaff}
          canGenerate={isSelf}
          targetUserId={targetUserId}
        />
      </div>
    </AppShell>
  );
}
