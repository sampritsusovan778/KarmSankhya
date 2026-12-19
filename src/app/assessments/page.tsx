import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentSession } from "@/lib/auth/session";
import { MESSAGES } from "@/lib/i18n/messages";
import { getActiveLocale } from "@/lib/i18n/server";
import { listCompetencyOntology } from "@/modules/competency";
import { getActiveExamQuestions, listTrainingMaterials } from "@/modules/assessment-ai";
import { AppShell } from "@/components/app-shell";
import { TrainerMaterialPanel } from "@/components/trainer-material-panel";

export default async function AssessmentsPage() {
  const session = await getCurrentSession();
  if (!session) redirect("/login");

  const locale = await getActiveLocale(session.preferredLang);
  const m = MESSAGES[locale];
  const isStaff = session.role === "TRAINER" || session.role === "ADMIN";

  const [materials, activeQuestions, competencies] = await Promise.all([
    listTrainingMaterials(session),
    getActiveExamQuestions(session),
    isStaff ? listCompetencyOntology(session) : Promise.resolve([]),
  ]);

  return (
    <AppShell user={session} locale={locale} activePath="/assessments">
      <div className="space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              {m.headingAssessments}
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Only SME-reviewed <code className="font-mono text-xs">ACTIVE</code> items appear in
              learner assessments. Every question is linked to a provenance chunk.
            </p>
          </div>
          <div className="flex gap-2">
            <Link
              href="/assessments/exam"
              className="rounded bg-blue-900 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-950"
            >
              {m.actionTakeExam} ({activeQuestions.length})
            </Link>
            {isStaff && (
              <Link
                href="/assessments/review"
                className="rounded border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-100"
              >
                {m.actionSmeQueue}
              </Link>
            )}
          </div>
        </div>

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
          <section className="rounded-lg border border-blue-200 bg-blue-50/50 p-6">
            <h2 className="text-base font-bold text-slate-900">
              Looking for study manuals and video lectures?
            </h2>
            <p className="mt-1 text-sm text-slate-700">
              All approved MoSPI/NSSTA training materials, open-access manuals, and verified video
              lectures now live in the unified Learning Library. This page is dedicated to
              proctored competency assessments.
            </p>
            <div className="mt-4">
              <Link
                href="/catalog?tab=materials"
                className="inline-flex rounded bg-blue-900 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-950"
              >
                Open Study Materials in Library →
              </Link>
            </div>
          </section>
        )}
      </div>
    </AppShell>
  );
}
