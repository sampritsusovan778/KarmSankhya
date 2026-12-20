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
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[#FF5A1F]">
              {isStaff ? "SME Governance · Material Ingestion" : "Proctored Evaluation · Edge ML"}
            </p>
            <h1 className="mt-1 font-serif text-3xl font-normal tracking-tight text-[#0F1115]">
              {m.headingAssessments}
            </h1>
            <p className="mt-1 text-sm text-[#646B75]">
              {isStaff
                ? "Manage material ingestion, generate or author DRAFT MCQs, and audit proctored attempts."
                : "Review exam scoring methodology, anti-cheat rules, and complete the webcam readiness check before starting."}
            </p>
          </div>
          {isStaff && (
            <div className="flex gap-2">
              <Link
                href="/assessments/review"
                className="sk-btn-hot px-4 py-2 text-xs"
              >
                {session.role === "ADMIN" ? m.navSmeIntegrityAudit : m.navSmeReview}
              </Link>
            </div>
          )}
        </div>

        {session.role === "ADMIN" && (
          <dl className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
            <div className="rounded-xl border border-emerald-200 border-t-2 border-t-[#047857] bg-emerald-50/70 p-4">
              <dt className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#047857]">
                Active Questions
              </dt>
              <dd className="mt-1 font-mono text-2xl font-bold tabular-nums text-[#047857]">
                {activeQuestions.length}
              </dd>
            </div>
            <div className="rounded-xl border border-[#D7DCE2] border-t-2 border-t-[#0F1115] bg-white p-4">
              <dt className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#646B75]">
                Pending Materials
              </dt>
              <dd className="mt-1 font-mono text-2xl font-bold tabular-nums text-[#0F1115]">
                {pendingMaterialsCount}
              </dd>
            </div>
            <Link
              href="/assessments/review"
              className="rounded-xl border border-red-200 border-t-2 border-t-[#B91C1C] bg-red-50/70 p-4 transition-colors hover:border-[#B91C1C]"
            >
              <dt className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#B91C1C]">
                Open Integrity Reviews →
              </dt>
              <dd className="mt-1 font-mono text-2xl font-bold tabular-nums text-[#B91C1C]">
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
            <section className="space-y-3" aria-labelledby="methods-heading">
              <h2 id="methods-heading" className="font-serif text-xl font-normal text-[#0F1115]">
                Exam Methods &amp; Scoring Rules
              </h2>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
                <article className="sk-card p-5">
                  <FileCheck2 className="h-5 w-5 text-[#FF5A1F]" aria-hidden="true" />
                  <h3 className="mt-3 text-sm font-semibold text-[#0F1115]">
                    Blueprint-Locked MCQs
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#646B75]">
                    Questions are shuffled server-side per attempt from SME-approved ACTIVE items
                    only. Answer keys never leave the server.
                  </p>
                </article>
                <article className="sk-card p-5">
                  <Clock className="h-5 w-5 text-[#0F1115]" aria-hidden="true" />
                  <h3 className="mt-3 text-sm font-semibold text-[#0F1115]">
                    Server-Verified Timer
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#646B75]">
                    Countdown begins when you start the attempt and auto-submits when expired.
                    Overtime submissions are flagged server-side.
                  </p>
                </article>
                <article className="sk-card p-5">
                  <Award className="h-5 w-5 text-[#047857]" aria-hidden="true" />
                  <h3 className="mt-3 text-sm font-semibold text-[#0F1115]">
                    Ledger Credit &amp; Lift
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#646B75]">
                    Clean submissions update your Competency Evidence Ledger with distractor-level
                    explanations and provenance citations.
                  </p>
                </article>
                <article className="sk-card p-5">
                  <ShieldAlert className="h-5 w-5 text-[#B91C1C]" aria-hidden="true" />
                  <h3 className="mt-3 text-sm font-semibold text-[#0F1115]">
                    Flagged Attempts
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#646B75]">
                    Auto-submitted or terminated sessions withhold automated L3/L4 credit until
                    reviewed by an NSSTA Trainer or Admin SME.
                  </p>
                </article>
              </div>
            </section>

            <section className="space-y-3 rounded-2xl border border-[#FF5A1F]/35 bg-[#FFE1D3]/40 p-5">
              <h2 className="font-mono text-[11px] font-semibold uppercase tracking-widest text-[#B8380B]">
                Proctored Assessment Rules (Mandatory)
              </h2>
              <ul className="grid grid-cols-1 gap-2 text-xs text-[#2A1406] sm:grid-cols-2">
                <li>• Keep webcam active and face clearly illuminated &amp; centered.</li>
                <li>• Continuous fullscreen lock is enforced (F11 / Escape blocked).</li>
                <li>• Do not switch tabs, minimize the window, or open other apps.</li>
                <li>• Copy, cut, paste, print, save, right-click, and DevTools are disabled.</li>
                <li>• <strong>3-Strike Policy:</strong> 3 violations trigger immediate auto-submission.</li>
                <li>• Privacy-first: Zero raw video frames are uploaded to any server.</li>
              </ul>
            </section>

            <ProctorReadinessPanel activeQuestionCount={activeQuestions.length} />
          </div>
        )}
      </div>
    </AppShell>
  );
}
