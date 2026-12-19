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
          <section className="space-y-3">
            <h2 className="text-lg font-semibold text-slate-900">
              Approved Training Materials ({materials.length})
            </h2>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {materials.map((mat) => (
                <article key={mat.id} className="rounded-lg border border-slate-200 bg-white p-5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-mono font-semibold text-blue-900">
                      {mat.competency.code} · {mat.sourceType}
                    </span>
                    <span className="rounded border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-semibold text-emerald-900">
                      {mat.status}
                    </span>
                  </div>
                  <h3 className="mt-2 text-base font-bold text-slate-900">{mat.title}</h3>
                  <p className="mt-1 font-mono text-xs text-slate-500">
                    {mat.fileName} · {mat.chunkCount} chunks
                  </p>
                </article>
              ))}
            </div>
          </section>
        )}
      </div>
    </AppShell>
  );
}
