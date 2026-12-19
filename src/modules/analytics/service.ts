import { db } from "@/lib/db";
import { assertPermission, type ActorContext } from "@/modules/identity";
import {
  computeEffectiveCompetency,
  getUserGapReport,
} from "@/modules/competency";
import {
  buildCompetencyHeatmap,
  computeTrainingLift,
  forecastTpacSeatDemand,
  type PrePostPair,
} from "./domain";

export async function getLearnerDashboardData(actor: ActorContext) {
  await assertPermission(actor, "analytics:learner", { ownerId: actor.id });

  const [gapReport, activeIdp, examAttempts, diagnosticAttempts] = await Promise.all([
    getUserGapReport(actor, actor.id),
    db.idpPlan.findFirst({
      where: { userId: actor.id, isActive: true },
      include: { items: true },
    }),
    db.assessmentAttempt.findMany({
      where: { userId: actor.id },
      orderBy: { submittedAt: "desc" },
      take: 5,
    }),
    db.diagnosticAttempt.findMany({
      where: { userId: actor.id },
      include: { competency: { select: { code: true } } },
      orderBy: { submittedAt: "desc" },
      take: 5,
    }),
  ]);

  const idpTotal = activeIdp?.items.length ?? 0;
  const idpCompleted =
    activeIdp?.items.filter((i) => i.status === "COMPLETED").length ?? 0;

  return {
    readinessPercent: gapReport.summary.readinessPercent,
    metCount: gapReport.summary.metCount,
    totalBenchmarks: gapReport.summary.totalBenchmarks,
    criticalGaps: gapReport.summary.criticalCount,
    diagnosticsNeeded: gapReport.summary.diagnosticRecommendedCount,
    idpTotal,
    idpCompleted,
    examAttempts: examAttempts.map((a) => ({
      id: a.id,
      title: a.title,
      scorePercent: a.scorePercent,
      submittedAt: a.submittedAt.toISOString(),
    })),
    diagnosticAttempts: diagnosticAttempts.map((d) => ({
      id: d.id,
      competencyCode: d.competency.code,
      derivedLevel: d.derivedLevel,
      scorePercent: d.scorePercent,
      submittedAt: d.submittedAt.toISOString(),
    })),
  };
}

export async function getTrainerDashboardData(actor: ActorContext) {
  await assertPermission(actor, "analytics:trainer", { divisionId: actor.divisionId });

  const [materials, questionsByStatus, jobs] = await Promise.all([
    db.trainingMaterial.groupBy({
      by: ["status"],
      _count: { id: true },
    }),
    db.questionBankItem.groupBy({
      by: ["status"],
      _count: { id: true },
    }),
    db.jobQueue.findMany({
      where: { queueName: "material-ingestion" },
      orderBy: { createdAt: "desc" },
      take: 10,
      select: { id: true, jobType: true, status: true, attempts: true, createdAt: true },
    }),
  ]);

  return {
    materialsByStatus: materials.map((m) => ({ status: m.status, count: m._count.id })),
    questionsByStatus: questionsByStatus.map((q) => ({ status: q.status, count: q._count.id })),
    recentJobs: jobs.map((j) => ({
      ...j,
      createdAt: j.createdAt.toISOString(),
    })),
  };
}

export async function getAdminDashboardData(actor: ActorContext) {
  await assertPermission(actor, "analytics:admin");

  const [users, competencies, evidence, benchmarks, batches] = await Promise.all([
    db.user.findMany({
      where: { isActive: true },
      include: { division: true },
    }),
    db.competency.findMany({ where: { isActive: true } }),
    db.competencyEvidence.findMany({ orderBy: { observedAt: "asc" } }),
    db.roleBenchmark.findMany({ include: { competency: { select: { code: true } } } }),
    db.trainingBatch.findMany({
      include: {
        catalogItem: {
          include: {
            mappings: {
              include: { competency: { select: { code: true } } },
            },
          },
        },
      },
      orderBy: { startDate: "asc" },
    }),
  ]);

  const compById = new Map(competencies.map((c) => [c.id, c]));
  const evidenceByUserComp = new Map<string, typeof evidence>();

  for (const ev of evidence) {
    const key = `${ev.userId}::${ev.competencyId}`;
    const list = evidenceByUserComp.get(key);
    if (list) {
      list.push(ev);
    } else {
      evidenceByUserComp.set(key, [ev]);
    }
  }

  const now = new Date();
  const heatmapInputs: Array<{ divisionCode: string; domain: string; effectiveLevel: number | null }> = [];
  const gapCountByCompetency = new Map<string, number>();
  const liftPairs: PrePostPair[] = [];

  for (const user of users) {
    for (const comp of competencies) {
      const key = `${user.id}::${comp.id}`;
      const rows = evidenceByUserComp.get(key) ?? [];
      if (rows.length === 0) continue;

      const effective = computeEffectiveCompetency(
        rows.map((r) => ({
          source: r.source,
          level: r.level,
          weight: r.weight,
          confidence: r.confidence,
          observedAt: r.observedAt,
          expiresAt: r.expiresAt,
        })),
        now
      );

      heatmapInputs.push({
        divisionCode: user.division.code,
        domain: comp.domain,
        effectiveLevel: effective.effectiveLevel,
      });

      const baselineRow = rows.find(
        (r) => r.source === "HRMS_BASELINE" || r.source === "DIAGNOSTIC"
      );
      const courseRow = [...rows]
        .reverse()
        .find((r) => r.source === "COURSE_COMPLETION");
      if (
        baselineRow &&
        courseRow &&
        courseRow.observedAt.getTime() >= baselineRow.observedAt.getTime()
      ) {
        liftPairs.push({
          baselineLevel: baselineRow.level,
          postCourseLevel: courseRow.level,
        });
      }
    }

    const userBenchmarks = benchmarks.filter(
      (b) =>
        b.designation === user.designation &&
        b.cadre === user.cadre &&
        (b.divisionCode === null || b.divisionCode === user.division.code)
    );
    for (const bm of userBenchmarks) {
      const key = `${user.id}::${bm.competencyId}`;
      const rows = evidenceByUserComp.get(key) ?? [];
      const eff = computeEffectiveCompetency(
        rows.map((r) => ({
          source: r.source,
          level: r.level,
          weight: r.weight,
          confidence: r.confidence,
          observedAt: r.observedAt,
          expiresAt: r.expiresAt,
        })),
        now
      );
      if ((eff.effectiveLevel ?? 0) < bm.targetLevel) {
        const compCode = bm.competency.code;
        gapCountByCompetency.set(compCode, (gapCountByCompetency.get(compCode) ?? 0) + 1);
      }
    }
  }

  const heatmap = buildCompetencyHeatmap(heatmapInputs);
  const lift = computeTrainingLift(liftPairs);
  const tpacForecast = forecastTpacSeatDemand(
    batches.map((b) => ({
      batchCode: b.batchCode,
      courseTitle: b.catalogItem.titleEn,
      competencyCode:
        b.catalogItem.mappings[0]?.competency.code ??
        compById.values().next().value?.code ??
        "UNKNOWN",
      seatCapacity: b.seatCapacity,
      seatsBooked: b.seatsBooked,
    })),
    gapCountByCompetency
  );

  return {
    totalOfficials: users.length,
    totalEvidenceRows: evidence.length,
    heatmap,
    lift,
    tpacForecast,
  };
}
