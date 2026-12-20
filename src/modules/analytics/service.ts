import { db } from "@/lib/db";
import {
  assertPermission,
  isNsstaTrainer,
  type ActorContext,
} from "@/modules/identity";
import {
  computeEffectiveCompetency,
  getUserGapReport,
} from "@/modules/competency";
import {
  computeItemTelemetry,
  type ItemAttemptObservation,
} from "@/modules/assessment-ai/domain";
import {
  buildCompetencyHeatmap,
  computeTrainingLift,
  detectLowMasteryCourses,
  forecastTpacSeatDemand,
  rankTpacNominationCandidates,
  type CourseEffectivenessInput,
  type NominationPriority,
  type PrePostPair,
  type RankedTpacNominee,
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
      submittedAt: (a.submittedAt ?? a.startedAt).toISOString(),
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

  const isTrainerScoped = actor.role === "TRAINER" && !isNsstaTrainer(actor);

  const [
    materials,
    questionsByStatus,
    jobs,
    diagAttempts,
    examAttempts,
    competencies,
    flaggedAttemptsCount,
    activeTraineesCount,
  ] = await Promise.all([
    db.trainingMaterial.groupBy({
      by: ["status"],
      where: isTrainerScoped ? { divisionId: actor.divisionId } : {},
      _count: { id: true },
    }),
    db.questionBankItem.groupBy({
      by: ["status"],
      where: isTrainerScoped
        ? { sourceChunk: { material: { divisionId: actor.divisionId } } }
        : {},
      _count: { id: true },
    }),
    db.jobQueue.findMany({
      where: { queueName: "material-ingestion" },
      orderBy: { createdAt: "desc" },
      take: 10,
      select: { id: true, jobType: true, status: true, attempts: true, createdAt: true },
    }),
    db.diagnosticAttempt.findMany({
      where: isTrainerScoped ? { user: { divisionId: actor.divisionId } } : {},
      select: {
        scorePercent: true,
        competency: { select: { id: true, code: true, nameEn: true } },
      },
    }),
    db.assessmentAttempt.findMany({
      where: isTrainerScoped ? { user: { divisionId: actor.divisionId } } : {},
      select: { scorePercent: true, responses: true },
    }),
    db.competency.findMany({
      select: { id: true, code: true, nameEn: true },
    }),
    db.assessmentAttempt.count({
      where: {
        proctoringStatus: { in: ["FLAGGED", "AUTO_SUBMITTED"] },
        ...(isTrainerScoped ? { user: { divisionId: actor.divisionId } } : {}),
      },
    }),
    db.user.count({
      where: {
        isActive: true,
        role: "OFFICIAL",
        ...(isTrainerScoped ? { divisionId: actor.divisionId } : {}),
      },
    }),
  ]);

  const compMeta = new Map(competencies.map((c) => [c.id, c]));

  // Cohort weak competencies aggregated across both DiagnosticAttempt and AssessmentAttempt rows.
  const weakBuckets = new Map<
    string,
    { code: string; nameEn: string; sumScore: number; count: number; failedCount: number }
  >();
  const addOutcome = (code: string, nameEn: string, scorePct: number) => {
    const existing = weakBuckets.get(code);
    const failed = scorePct < 65 ? 1 : 0;
    if (existing) {
      existing.sumScore += scorePct;
      existing.count += 1;
      existing.failedCount += failed;
    } else {
      weakBuckets.set(code, {
        code,
        nameEn,
        sumScore: scorePct,
        count: 1,
        failedCount: failed,
      });
    }
  };

  for (const d of diagAttempts) {
    addOutcome(d.competency.code, d.competency.nameEn, d.scorePercent);
  }

  // Item telemetry health counts computed via Classical Test Theory domain helper.
  const observations: ItemAttemptObservation[] = [];
  for (const attempt of examAttempts) {
    if (!Array.isArray(attempt.responses)) continue;
    for (const entry of attempt.responses) {
      if (
        entry !== null &&
        typeof entry === "object" &&
        "questionId" in entry &&
        "isCorrect" in entry &&
        typeof entry.questionId === "string" &&
        typeof entry.isCorrect === "boolean"
      ) {
        observations.push({
          questionId: entry.questionId,
          isCorrect: entry.isCorrect,
          totalScorePercent: attempt.scorePercent,
        });
        if ("competencyId" in entry && typeof entry.competencyId === "string") {
          const meta = compMeta.get(entry.competencyId);
          if (meta) {
            addOutcome(meta.code, meta.nameEn, entry.isCorrect ? 100 : 0);
          }
        }
      }
    }
  }

  const weakCompetencies = Array.from(weakBuckets.values())
    .map((b) => ({
      code: b.code,
      nameEn: b.nameEn,
      attempts: b.count,
      avgScorePercent: Number((b.sumScore / b.count).toFixed(1)),
      failureRatePercent: Number(((b.failedCount / b.count) * 100).toFixed(1)),
    }))
    .sort((a, b) => a.avgScorePercent - b.avgScorePercent);

  const telemetryItems = computeItemTelemetry(observations);
  const telemetryHealthSummary = {
    OPTIMAL: telemetryItems.filter((i) => i.healthLabel === "OPTIMAL").length,
    TOO_HARD: telemetryItems.filter((i) => i.healthLabel === "TOO_HARD").length,
    TOO_EASY: telemetryItems.filter((i) => i.healthLabel === "TOO_EASY").length,
    LOW_DISCRIMINATION: telemetryItems.filter((i) => i.healthLabel === "LOW_DISCRIMINATION").length,
    INSUFFICIENT_DATA: telemetryItems.filter((i) => i.healthLabel === "INSUFFICIENT_DATA").length,
  };

  const pendingMaterialsCount =
    materials.find((m) => m.status === "PENDING")?._count.id ?? 0;

  return {
    materialsByStatus: materials.map((m) => ({ status: m.status, count: m._count.id })),
    questionsByStatus: questionsByStatus.map((q) => ({ status: q.status, count: q._count.id })),
    recentJobs: jobs.map((j) => ({
      ...j,
      createdAt: j.createdAt.toISOString(),
    })),
    weakCompetencies,
    telemetryHealthSummary,
    flaggedAttemptsCount,
    pendingMaterialsCount,
    activeTraineesCount,
  };
}

export async function getAdminDashboardData(actor: ActorContext) {
  await assertPermission(actor, "analytics:admin");

  const twelveMonthsAgo = new Date(Date.now() - 365 * 24 * 60 * 60 * 1000);

  const [
    users,
    competencies,
    evidence,
    benchmarks,
    batches,
    draftQuestionsCount,
    flaggedAttemptsCount,
    failedJobsCount,
    enrollments,
    diagAttempts,
  ] = await Promise.all([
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
              include: { competency: { select: { id: true, code: true } } },
            },
          },
        },
      },
      orderBy: { startDate: "asc" },
    }),
    db.questionBankItem.count({ where: { status: "DRAFT" } }),
    db.assessmentAttempt.count({
      where: { proctoringStatus: { in: ["FLAGGED", "AUTO_SUBMITTED"] } },
    }),
    db.jobQueue.count({
      where: { status: { in: ["FAILED", "DEAD_LETTER"] } },
    }),
    db.courseEnrollment.findMany({
      where: { status: "COMPLETED" },
      include: {
        catalogItem: {
          include: {
            mappings: {
              include: { competency: { select: { id: true, code: true } } },
            },
          },
        },
      },
    }),
    db.diagnosticAttempt.findMany({
      select: {
        userId: true,
        competencyId: true,
        scorePercent: true,
        submittedAt: true,
      },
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

  // Count recent NSSTA_TPAC completions per user for fairness penalty.
  const recentTpacByUser = new Map<string, number>();
  for (const enr of enrollments) {
    if (
      enr.catalogItem.source === "NSSTA_TPAC" &&
      enr.completedAt &&
      enr.completedAt >= twelveMonthsAgo
    ) {
      recentTpacByUser.set(enr.userId, (recentTpacByUser.get(enr.userId) ?? 0) + 1);
    }
  }

  const now = new Date();
  const heatmapInputs: Array<{ divisionCode: string; domain: string; effectiveLevel: number | null }> = [];
  const gapCountByCompetency = new Map<string, number>();
  const candidatesByCompetency = new Map<
    string,
    Array<{
      userId: string;
      fullName: string;
      employeeCode: string;
      divisionCode: string;
      cadre: string;
      targetLevel: number;
      effectiveLevel: number | null;
      priority: NominationPriority;
      recentTpacCount: number;
    }>
  >();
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
    const highestGapByComp = new Map<
      string,
      { targetLevel: number; effectiveLevel: number | null; priority: NominationPriority }
    >();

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
      const gap = bm.targetLevel - (eff.effectiveLevel ?? 0);
      if (gap > 0) {
        const compCode = bm.competency.code;
        gapCountByCompetency.set(compCode, (gapCountByCompetency.get(compCode) ?? 0) + 1);
        if (user.role === "OFFICIAL") {
          const priority: NominationPriority =
            bm.kind === "CURRENT_ROLE" && gap >= 2
              ? "CRITICAL"
              : bm.kind === "CURRENT_ROLE" || gap >= 2
                ? "HIGH"
                : bm.kind === "DIVISIONAL_MANDATE"
                  ? "MEDIUM"
                  : "LOW";
          const prev = highestGapByComp.get(compCode);
          if (!prev || bm.targetLevel > prev.targetLevel) {
            highestGapByComp.set(compCode, {
              targetLevel: bm.targetLevel,
              effectiveLevel: eff.effectiveLevel,
              priority,
            });
          }
        }
      }
    }

    for (const [compCode, g] of highestGapByComp.entries()) {
      const list = candidatesByCompetency.get(compCode) ?? [];
      list.push({
        userId: user.id,
        fullName: user.fullName,
        employeeCode: user.employeeCode,
        divisionCode: user.division.code,
        cadre: user.cadre,
        targetLevel: g.targetLevel,
        effectiveLevel: g.effectiveLevel,
        priority: g.priority,
        recentTpacCount: recentTpacByUser.get(user.id) ?? 0,
      });
      candidatesByCompetency.set(compCode, list);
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

  const tpacNominationRankings: Record<string, RankedTpacNominee[]> = {};
  for (const row of tpacForecast) {
    const candidates = candidatesByCompetency.get(row.competencyCode) ?? [];
    tpacNominationRankings[row.batchCode] = rankTpacNominationCandidates(
      candidates,
      row.openSeats
    );
  }

  // Course Effectiveness: completions vs subsequent verified diagnostic scores on mapped competency.
  const effBuckets = new Map<string, CourseEffectivenessInput>();
  for (const enr of enrollments) {
    const item = enr.catalogItem;
    const compId = item.mappings[0]?.competency.id;
    const compCode = item.mappings[0]?.competency.code ?? "—";
    let bucket = effBuckets.get(item.id);
    if (!bucket) {
      bucket = {
        catalogItemId: item.id,
        externalId: item.externalId,
        courseTitle: item.titleEn,
        source: item.source,
        competencyCode: compCode,
        completionCount: 0,
        verifiedScores: [],
      };
      effBuckets.set(item.id, bucket);
    }
    bucket.completionCount += 1;

    if (compId && enr.completedAt) {
      for (const da of diagAttempts) {
        if (
          da.userId === enr.userId &&
          da.competencyId === compId &&
          da.submittedAt >= enr.completedAt
        ) {
          bucket.verifiedScores.push(da.scorePercent);
        }
      }
    }
  }
  const courseEffectiveness = detectLowMasteryCourses(Array.from(effBuckets.values()));

  return {
    totalOfficials: users.length,
    totalEvidenceRows: evidence.length,
    pendingGovernanceCount: draftQuestionsCount + flaggedAttemptsCount,
    draftQuestionsCount,
    flaggedAttemptsCount,
    failedJobsCount,
    heatmap,
    lift,
    tpacForecast,
    tpacNominationRankings,
    courseEffectiveness,
  };
}

export async function getTpacNominationRanking(
  actor: ActorContext,
  batchCode: string
) {
  await assertPermission(actor, "analytics:admin");
  const admin = await getAdminDashboardData(actor);
  const batch = admin.tpacForecast.find((b) => b.batchCode === batchCode);
  if (!batch) {
    throw new Error(`TPAC batch "${batchCode}" not found.`);
  }
  return {
    batch,
    nominees: admin.tpacNominationRankings[batchCode] ?? [],
  };
}
