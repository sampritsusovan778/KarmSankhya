import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentSession } from "@/lib/auth/session";
import { getActiveLocale } from "@/lib/i18n/server";
import { getActiveExamQuestions } from "@/modules/assessment-ai";
import { AppShell } from "@/components/app-shell";
import { GovernedExamRunner } from "@/components/governed-exam-runner";

export default async function ExamPage() {
  const session = await getCurrentSession();
  if (!session) redirect("/login");

  const locale = await getActiveLocale(session.preferredLang);
  const questions = await getActiveExamQuestions(session);

  return (
    <AppShell user={session} locale={locale} activePath="/assessments">
      <div className="mx-auto max-w-3xl space-y-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Active Governed Assessment
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Includes only SME-approved <code className="font-mono text-xs">ACTIVE</code> questions
              with distractor-level cited explanations after submission.
            </p>
          </div>
          <Link
            href="/assessments"
            className="rounded border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100"
          >
            Back
          </Link>
        </div>

        {questions.length === 0 ? (
          <div className="rounded-lg border border-slate-200 bg-white p-6 text-sm text-slate-600">
            No ACTIVE assessment questions are currently published.
          </div>
        ) : (
          <GovernedExamRunner questions={questions} />
        )}
      </div>
    </AppShell>
  );
}
