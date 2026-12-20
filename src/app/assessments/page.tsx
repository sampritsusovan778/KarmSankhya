import Link from "next/link";
import { redirect } from "next/navigation";
import { Clock, ShieldAlert, FileCheck2, Award } from "lucide-react";
import { getCurrentSession } from "@/lib/auth/session";
import { MESSAGES } from "@/lib/i18n/messages";
import { getActiveLocale } from "@/lib/i18n/server";
import { listCompetencyOntology } from "@/modules/competency";
import {
  getActiveExamQuestions,
  listAssessmentAttemptsForReview,
  listTrainingMaterials,
} from "@/modules/assessment-ai";
import { AppShell } from "@/components/app-shell";
import { TrainerMaterialPanel } from "@/components/trainer-material-panel";
import { ProctorReadinessPanel } from "@/components/proctor-readiness-panel";

export default async function AssessmentsPage() {
  const session = await getCurrentSession();
  if (!session) redirect("/login");

  const locale = await getActiveLocale(session.preferredLang);
  const m = MESSAGES[locale];
  const isStaff = session.role === "TRAINER" || session.role === "ADMIN";

  const [activeQuestions, materials, competencies, attempts] = await Promise.all([
    getActiveExamQuestions(session),
    isStaff ? listTrainingMaterials(session) : Promise.resolve([]),
    isStaff ? listCompetencyOntology(session) : Promise.resolve([]),
    session.role === "ADMIN" ? listAssessmentAttemptsForReview(session) : Promise.resolve([]),
  ]);

  const pendingMaterialsCount = materials.filter((mat) => mat.status === "PENDING").length;
  const openIntegrityCount = attempts.filter(
    (a) => a.proctoringStatus === "FLAGGED" || a.proctoringStatus === "AUTO_SUBMITTED"
  ).length;

  return (
    <AppShell user={session} locale={locale} activePath="/assessments">
      <div className="space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              {m.headingAssessments}
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              {isStaff
                ? "Manage material ingestion, generate DRAFT MCQs, and audit proctored attempts."
                : "Review exam scoring methodology, anti-cheat rules, and complete the webcam readiness check before starting."}
            </p>
          </div>
          {isStaff && (
            <div className="flex gap-2">
              <Link
                href="/assessments/review"
                className="rounded bg-blue-900 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-950"
              >
                {session.role === "ADMIN" ? m.navSmeIntegrityAudit : m.navSmeReview}
              </Link>
            </div>
          )}
        </div>

        {session.role === "ADMIN" && (
          <dl className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-md border border-emerald-200 bg-emerald-50 p-3.5">
              <dt className="text-[11px] font-semibold uppercase tracking-wide text-emerald-900">
                Active Questions
              </dt>
              <dd className="mt-1 font-mono text-2xl font-bold tabular-nums text-emerald-800">
                {activeQuestions.length}
              </dd>
            </div>
            <div className="rounded-md border border-slate-200 bg-white p-3.5">
              <dt className="text-[11px] font-semibold uppercase tracking-wide text-slate-600">
                Pending Materials
              </dt>
              <dd className="mt-1 font-mono text-2xl font-bold tabular-nums text-slate-900">
                {pendingMaterialsCount}
              </dd>
            </div>
            <Link
              href="/assessments/review"
              className="rounded-md border border-red-200 bg-red-50 p-3.5 transition-colors hover:border-red-400"
            >
              <dt className="text-[11px] font-semibold uppercase tracking-wide text-red-900">
                Open Integrity Reviews →
              </dt>
              <dd className="mt-1 font-mono text-2xl font-bold tabular-nums text-red-800">
                {openIntegrityCount}
              </dd>
            </Link>
          </dl>
        )}

        {isStaff ? (
          <TrainerMaterialPanel
            competencies={competencies.map((c) => ({
              id: c.id,
              code: c.code,
              nameEn: c.nameEn,
            }))}
            materials={materials.map((mat) => ({
              id: mat.id,
              title: mat.title,
              fileName: mat.fileName,
              sourceType: mat.sourceType,
              status: mat.status,
              chunkCount: mat.chunkCount,
              competencyCode: mat.competency.code,
              chunks: mat.chunks.map((ch) => ({
                id: ch.id,
                chunkIndex: ch.chunkIndex,
                content: ch.content,
              })),
            }))}
          />
        ) : (
          <div className="space-y-6">
            {/* Exam Methods & Scoring Rules */}
            <section className="space-y-3" aria-labelledby="methods-heading">
              <h2 id="methods-heading" className="text-base font-bold text-slate-900">
                Exam Methods &amp; Scoring Rules
              </h2>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
                <article className="rounded-md border-2 border-slate-200 bg-white p-4">
                  <FileCheck2 className="h-5 w-5 text-blue-900" aria-hidden="true" />
                  <h3 className="mt-2.5 text-sm font-bold text-slate-900">Blueprint-Locked MCQs</h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">
                    Questions are shuffled server-side per attempt from SME-approved ACTIVE items
                    only. Answer keys never leave the server.
                  </p>
                </article>
                <article className="rounded-md border-2 border-slate-200 bg-white p-4">
                  <Clock className="h-5 w-5 text-blue-900" aria-hidden="true" />
                  <h3 className="mt-2.5 text-sm font-bold text-slate-900">Server-Verified Timer</h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">
                    Countdown begins when you start the attempt and auto-submits when expired.
                    Overtime submissions are flagged server-side.
                  </p>
                </article>
                <article className="rounded-md border-2 border-slate-200 bg-white p-4">
                  <Award className="h-5 w-5 text-emerald-800" aria-hidden="true" />
                  <h3 className="mt-2.5 text-sm font-bold text-slate-900">Ledger Credit &amp; Lift</h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">
                    Clean submissions update your Competency Evidence Ledger with distractor-level
                    explanations and provenance citations.
                  </p>
                </article>
                <article className="rounded-md border-2 border-slate-200 bg-white p-4">
                  <ShieldAlert className="h-5 w-5 text-red-700" aria-hidden="true" />
                  <h3 className="mt-2.5 text-sm font-bold text-slate-900">Flagged Attempts</h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">
                    Auto-submitted or terminated sessions withhold automated L3/L4 credit until
                    reviewed by an NSSTA Trainer or Admin SME.
                  </p>
                </article>
              </div>
            </section>

            {/* Proctored Rules */}
            <section className="rounded-lg border border-amber-300 bg-amber-50/60 p-5 space-y-2.5">
              <h2 className="text-sm font-bold uppercase tracking-wide text-amber-950">
                Proctored Assessment Rules (Mandatory)
              </h2>
              <ul className="grid grid-cols-1 gap-2 text-xs text-amber-950 sm:grid-cols-2">
                <li>• Keep webcam active and face clearly illuminated &amp; centered.</li>
                <li>• Continuous fullscreen lock is enforced (F11 / Escape blocked).</li>
                <li>• Do not switch tabs, minimize the window, or open other apps.</li>
                <li>• Copy, cut, paste, print, save, right-click, and DevTools are disabled.</li>
                <li>• <strong>3-Strike Policy:</strong> 3 violations trigger immediate auto-submission.</li>
                <li>• Privacy-first: Zero raw video frames are uploaded to any server.</li>
              </ul>
            </section>

            {/* Interactive Webcam Readiness Panel */}
            <ProctorReadinessPanel activeQuestionCount={activeQuestions.length} />
          </div>
        )}
      </div>
    </AppShell>
  );
}
