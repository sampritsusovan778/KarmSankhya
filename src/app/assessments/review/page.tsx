import Link from "next/link";
import { redirect } from "next/navigation";
import { evaluateAccess } from "@/lib/auth/rbac";
import { getCurrentSession } from "@/lib/auth/session";
import { MESSAGES } from "@/lib/i18n/messages";
import { getActiveLocale } from "@/lib/i18n/server";
import {
  getQuestionItemTelemetry,
  listQuestionBankForReview,
} from "@/modules/assessment-ai";
import { AppShell } from "@/components/app-shell";
import { QuestionReviewCard } from "@/components/question-review-card";

export default async function ReviewQueuePage() {
  const session = await getCurrentSession();
  if (!session) redirect("/login");

  const locale = await getActiveLocale(session.preferredLang);
  const m = MESSAGES[locale];

  if (!evaluateAccess(session, "assessment:review").allowed) {
    return (
      <AppShell user={session} locale={locale} activePath="/assessments">
        <div role="alert" className="rounded-lg border border-amber-300 bg-amber-50 p-6 text-sm font-medium text-amber-900">
          {m.accessDenied}
        </div>
      </AppShell>
    );
  }

  const [questions, telemetry] = await Promise.all([
    listQuestionBankForReview(session),
    getQuestionItemTelemetry(session),
  ]);
  const telemetryById = new Map(telemetry.map((t) => [t.questionId, t]));

  return (
    <AppShell user={session} locale={locale} activePath="/assessments">
      <div className="space-y-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              SME Question Bank Governance &amp; Item Telemetry
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Enforced lifecycle:{" "}
              <code className="font-mono text-xs">DRAFT → APPROVED → ACTIVE → RETIRED</code>.
              Direct jumps from DRAFT to ACTIVE are blocked.
            </p>
          </div>
          <Link
            href="/assessments"
            className="rounded border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100"
          >
            Back
          </Link>
        </div>

        <div className="space-y-4">
          {questions.length === 0 ? (
            <p className="rounded-lg border border-slate-200 bg-white p-6 text-sm text-slate-600">
              No question bank items available in your division scope.
            </p>
          ) : (
            questions.map((q) => (
              <QuestionReviewCard
                key={q.id}
                item={q}
                telemetry={telemetryById.get(q.id)}
              />
            ))
          )}
        </div>
      </div>
    </AppShell>
  );
}
