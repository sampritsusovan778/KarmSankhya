import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentSession } from "@/lib/auth/session";
import { getActiveLocale } from "@/lib/i18n/server";
import { getDiagnosticBlueprint } from "@/modules/competency";
import { AppShell } from "@/components/app-shell";
import { DiagnosticRunner } from "@/components/diagnostic-runner";

export default async function DiagnosticPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const session = await getCurrentSession();
  if (!session) redirect("/login");

  const locale = await getActiveLocale(session.preferredLang);
  const { code } = await params;

  const blueprint = await getDiagnosticBlueprint(session, decodeURIComponent(code));

  return (
    <AppShell user={session} locale={locale} activePath="/dashboard">
      <div className="mx-auto max-w-3xl space-y-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="font-mono text-xs font-semibold text-blue-900">
              {blueprint.competency.code} · {blueprint.competency.domain}
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
              {locale === "hi" ? blueprint.competency.nameHi : blueprint.competency.nameEn}
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Blueprint-locked baseline diagnostic ({blueprint.questions.length} items). Submitting
              appends a weighted <code className="font-mono text-xs">DIAGNOSTIC</code> evidence entry
              valid for {blueprint.competency.validityMonths} months.
            </p>
          </div>
          <Link
            href="/dashboard#gaps"
            className="rounded border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100"
          >
            Back to Gaps
          </Link>
        </div>

        {blueprint.questions.length === 0 ? (
          <div className="rounded-lg border border-slate-200 bg-white p-6 text-sm text-slate-700">
            No active diagnostic blueprint questions are authored for{" "}
            <span className="font-mono font-semibold">{blueprint.competency.code}</span> yet.
          </div>
        ) : (
          <DiagnosticRunner
            competencyCode={blueprint.competency.code}
            questions={blueprint.questions}
          />
        )}

        {blueprint.recentAttempts.length > 0 && (
          <section className="rounded-lg border border-slate-200 bg-white p-4">
            <h2 className="text-sm font-semibold text-slate-900">Recent Diagnostic Attempts</h2>
            <ul className="mt-2 divide-y divide-slate-100 text-xs">
              {blueprint.recentAttempts.map((a) => (
                <li key={a.id} className="flex items-center justify-between py-2">
                  <span className="font-mono text-slate-600">{a.submittedAt}</span>
                  <span className="font-semibold text-slate-900">
                    L{a.derivedLevel} ({a.correctCount}/{a.questionCount} · {a.scorePercent}%)
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </AppShell>
  );
}
