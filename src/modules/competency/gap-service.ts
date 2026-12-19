import { db } from "@/lib/db";
import { assertPermission, type ActorContext } from "@/modules/identity";
import {
  SOURCE_BASE_CONFIDENCE,
  SOURCE_WEIGHTS,
  computeEffectiveCompetency,
  computeExpiryDate,
  type EffectiveCompetencyResult,
} from "./domain";
import {
  computeGapSummary,
  scoreDiagnosticAttempt,
  type GapSummary,
} from "./gap-domain";

export async function getUserGapReport(
  actor: ActorContext,
  targetUserId?: string
): Promise<{
  subject: {
    id: string;
    fullName: string;
    employeeCode: string;
    designation: string;
    cadre: string;
    divisionCode: string;
  };
  summary: GapSummary;
}> {
  const userId = targetUserId ?? actor.id;
  const subject = await db.user.findUnique({
    where: { id: userId },
    include: { division: true },
  });
  if (!subject) {
    throw new Error("Subject user not found.");
  }

  await assertPermission(actor, "competency:read", {
    ownerId: subject.id,
    divisionId: subject.divisionId,
    cadre: subject.cadre,
  });

  const [benchmarks, evidence] = await Promise.all([
    db.roleBenchmark.findMany({
      where: {
        designation: subject.designation,
        cadre: subject.cadre,
        OR: [{ divisionCode: null }, { divisionCode: subject.division.code }],
      },
      include: { competency: true },
    }),
    db.competencyEvidence.findMany({
      where: { userId: subject.id },
      orderBy: { observedAt: "desc" },
    }),
  ]);

  const evidenceByComp = new Map<string, typeof evidence>();
  for (const row of evidence) {
    const bucket = evidenceByComp.get(row.competencyId);
    if (bucket) {
      bucket.push(row);
    } else {
      evidenceByComp.set(row.competencyId, [row]);
    }
  }

  const now = new Date();
  const effectiveMap = new Map<string, EffectiveCompetencyResult>();
  for (const bm of benchmarks) {
    if (!effectiveMap.has(bm.competencyId)) {
      const compEvidence = evidenceByComp.get(bm.competencyId) ?? [];
      effectiveMap.set(
        bm.competencyId,
        computeEffectiveCompetency(
          compEvidence.map((e) => ({
            source: e.source,
            level: e.level,
            weight: e.weight,
            confidence: e.confidence,
            observedAt: e.observedAt,
            expiresAt: e.expiresAt,
          })),
          now
        )
      );
    }
  }

  const summary = computeGapSummary(
    benchmarks.map((bm) => ({
      benchmarkId: bm.id,
      competencyId: bm.competencyId,
      competencyCode: bm.competency.code,
      competencyNameEn: bm.competency.nameEn,
      competencyNameHi: bm.competency.nameHi,
      domain: bm.competency.domain,
      kind: bm.kind,
      targetLevel: bm.targetLevel,
      isMandatory: bm.isMandatory,
      divisionCode: bm.divisionCode,
    })),
    effectiveMap
  );

  return {
    subject: {
      id: subject.id,
      fullName: subject.fullName,
      employeeCode: subject.employeeCode,
      designation: subject.designation,
      cadre: subject.cadre,
      divisionCode: subject.division.code,
    },
    summary,
  };
}

function parseOptionsArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string");
}

export async function getDiagnosticBlueprint(
  actor: ActorContext,
  competencyCode: string
) {
  await assertPermission(actor, "assessment:take", { ownerId: actor.id });

  const competency = await db.competency.findUnique({
    where: { code: competencyCode.toUpperCase() },
  });
  if (!competency) {
    throw new Error("Competency not found.");
  }

  const questions = await db.diagnosticQuestion.findMany({
    where: { competencyId: competency.id, isActive: true },
    orderBy: [{ targetLevel: "asc" }, { id: "asc" }],
    select: {
      id: true,
      targetLevel: true,
      stem: true,
      options: true,
      blueprintTag: true,
    },
  });

  const recentAttempts = await db.diagnosticAttempt.findMany({
    where: { userId: actor.id, competencyId: competency.id },
    orderBy: { submittedAt: "desc" },
    take: 5,
    select: {
      id: true,
      scorePercent: true,
      derivedLevel: true,
      correctCount: true,
      questionCount: true,
      submittedAt: true,
    },
  });

  return {
    competency: {
      id: competency.id,
      code: competency.code,
      nameEn: competency.nameEn,
      nameHi: competency.nameHi,
      domain: competency.domain,
      validityMonths: competency.validityMonths,
    },
    questions: questions.map((q) => ({
      id: q.id,
      targetLevel: q.targetLevel,
      stem: q.stem,
      options: parseOptionsArray(q.options),
      blueprintTag: q.blueprintTag,
    })),
    recentAttempts: recentAttempts.map((a) => ({
      ...a,
      submittedAt: a.submittedAt.toISOString(),
    })),
  };
}

export async function submitDiagnosticAttempt(
  actor: ActorContext,
  input: {
    competencyCode: string;
    answers: Array<{ questionId: string; selectedIndex: number }>;
  }
) {
  await assertPermission(actor, "assessment:take", { ownerId: actor.id });

  return db.$transaction(async (tx) => {
    const competency = await tx.competency.findUnique({
      where: { code: input.competencyCode.toUpperCase() },
    });
    if (!competency) {
      throw new Error("Competency not found.");
    }

    const questions = await tx.diagnosticQuestion.findMany({
      where: { competencyId: competency.id, isActive: true },
      orderBy: [{ targetLevel: "asc" }, { id: "asc" }],
    });

    const answerMap = new Map<string, number>();
    for (const a of input.answers) {
      answerMap.set(a.questionId, a.selectedIndex);
    }

    const scored = scoreDiagnosticAttempt(
      questions.map((q) => ({
        id: q.id,
        targetLevel: q.targetLevel,
        correctIndex: q.correctIndex,
        explanation: q.explanation,
      })),
      answerMap
    );

    const observedAt = new Date();
    const expiresAt = computeExpiryDate(observedAt, competency.validityMonths);

    const evidence = await tx.competencyEvidence.create({
      data: {
        userId: actor.id,
        competencyId: competency.id,
        source: "DIAGNOSTIC",
        level: scored.derivedLevel,
        weight: SOURCE_WEIGHTS.DIAGNOSTIC,
        confidence: SOURCE_BASE_CONFIDENCE.DIAGNOSTIC,
        notes: `Baseline diagnostic (${scored.correctCount}/${scored.questionCount}, ${scored.scorePercent}%)`,
        observedAt,
        expiresAt,
      },
    });

    const attempt = await tx.diagnosticAttempt.create({
      data: {
        userId: actor.id,
        competencyId: competency.id,
        questionCount: scored.questionCount,
        correctCount: scored.correctCount,
        scorePercent: scored.scorePercent,
        derivedLevel: scored.derivedLevel,
        responses: scored.breakdown,
        evidenceId: evidence.id,
        submittedAt: observedAt,
      },
    });

    await tx.auditLog.create({
      data: {
        actorId: actor.id,
        actorEmail: actor.email,
        actorRole: actor.role,
        action: "ASSESSMENT_SUBMITTED",
        entityType: "DiagnosticAttempt",
        entityId: attempt.id,
        divisionId: actor.divisionId,
        cadre: actor.cadre,
        reason: `Completed diagnostic for ${competency.code} → L${scored.derivedLevel}`,
        metadata: {
          competencyCode: competency.code,
          scorePercent: scored.scorePercent,
          derivedLevel: scored.derivedLevel,
          evidenceId: evidence.id,
        },
      },
    });

    return {
      attemptId: attempt.id,
      evidenceId: evidence.id,
      competencyCode: competency.code,
      ...scored,
    };
  });
}
