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
  const defaultTrainee = isStaff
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
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[#FF5A1F]">
              Constraint-Aware Pathway · Prerequisite DAG
            </p>
            <h1 className="mt-1 font-serif text-3xl font-normal tracking-tight text-[#0F1115]">
              {m.headingIdp}
            </h1>
            <p className="mt-1 text-sm text-[#646B75]">
              {subject && !isSelf
                ? `Inspecting IDP for ${subject.fullName} (${subject.division.code} · ${subject.cadre}). `
                : ""}
              Prerequisite-aware, weekly-hour-budgeted pathway generated directly from verified
              competency gaps.
            </p>
          </div>
          <Link
            href="/catalog"
            className="inline-flex items-center rounded-full border border-[#0F1115] bg-white px-4 py-2 text-xs font-semibold text-[#0F1115] hover:bg-[#F7F8FA]"
          >
            {m.navCatalog}
          </Link>
        </div>

        {isStaff && officials.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[#D7DCE2] bg-white p-3">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#646B75]">
              Inspect Official:
            </span>
            {officials.map((o) => (
              <Link
                key={o.id}
                href={`/idp?userId=${encodeURIComponent(o.id)}`}
                className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                  o.id === targetUserId
                    ? "bg-[#0F1115] text-white"
                    : "border border-[#D7DCE2] bg-[#F7F8FA] text-[#2A2E35] hover:border-[#0F1115]"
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
