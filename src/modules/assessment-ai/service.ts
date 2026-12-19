import { db } from "@/lib/db";
import { resolveLLMAdapter } from "@/lib/adapters/llm";
import { formatCitationLabel, parseDocumentBuffer, parseTextMaterial } from "@/lib/parsers";
import { assertPermission, type ActorContext } from "@/modules/identity";
import {
  SOURCE_BASE_CONFIDENCE,
  SOURCE_WEIGHTS,
  computeExpiryDate,
} from "@/modules/competency/domain";
import {
  canTransitionQuestionStatus,
  computeItemTelemetry,
  deriveCompetencyLevelsFromExam,
  evaluateProctoringStatus,
  generatedMcqSchema,
  type ItemAttemptObservation,
  type ProctoringEvent,
  type QuestionStatus,
} from "./domain";

function parseStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string");
}

export async function listTrainingMaterials(actor: ActorContext) {
  await assertPermission(actor, "competency:read", { ownerId: actor.id });

  const where =
    actor.role === "ADMIN"
      ? {}
      : actor.role === "TRAINER"
        ? { OR: [{ divisionId: actor.divisionId }, { status: "APPROVED" as const }] }
        : { status: "APPROVED" as const };

  return db.trainingMaterial.findMany({
    where,
    include: {
      competency: { select: { code: true, nameEn: true } },
      uploadedBy: { select: { fullName: true, email: true } },
      chunks: {
        orderBy: { chunkIndex: "asc" },
        take: 50,
        select: {
          id: true,
          chunkIndex: true,
          content: true,
          pageNumber: true,
          slideNumber: true,
          timestampRange: true,
          tokenEstimate: true,
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });
}

export async function ingestTrainingMaterial(
  actor: ActorContext,
  input: {
    title: string;
    fileName: string;
    sourceType: "PDF" | "DOCX" | "PPTX" | "TRANSCRIPT";
    competencyId: string;
    content?: string;
    buffer?: Buffer;
  }
) {
  await assertPermission(actor, "material:ingest", { divisionId: actor.divisionId });

  const parsedChunks = input.buffer
    ? await parseDocumentBuffer(input.buffer, input.fileName, input.sourceType)
    : parseTextMaterial(input.content ?? "", input.sourceType);
  if (parsedChunks.length === 0) {
    throw new Error("No readable text chunks could be extracted from material.");
  }

  return db.$transaction(async (tx) => {
    const material = await tx.trainingMaterial.create({
      data: {
        title: input.title,
        fileName: input.fileName,
        sourceType: input.sourceType,
        status: "PENDING",
        competencyId: input.competencyId,
        divisionId: actor.divisionId,
        uploadedById: actor.id,
        chunkCount: parsedChunks.length,
        chunks: {
          create: parsedChunks.map((c) => ({
            chunkIndex: c.chunkIndex,
            content: c.content,
            pageNumber: c.pageNumber ?? null,
            slideNumber: c.slideNumber ?? null,
            timestampRange: c.timestampRange ?? null,
            tokenEstimate: c.tokenEstimate,
          })),
        },
      },
      include: { chunks: { orderBy: { chunkIndex: "asc" } } },
    });

    await tx.jobQueue.create({
      data: {
        queueName: "material-ingestion",
        jobType: "EMBED_CHUNKS",
        dedupeKey: `embed-${material.id}`,
        payload: { materialId: material.id, chunkCount: parsedChunks.length },
        status: "PENDING",
      },
    });

    await tx.auditLog.create({
      data: {
        actorId: actor.id,
        actorEmail: actor.email,
        actorRole: actor.role,
        action: "GOVERNANCE_TRANSITION",
        entityType: "TrainingMaterial",
        entityId: material.id,
        divisionId: actor.divisionId,
        cadre: actor.cadre,
        reason: `Ingested ${input.sourceType} "${input.title}" (${parsedChunks.length} provenance chunks)`,
      },
    });

    return material;
  });
}

export async function approveTrainingMaterial(
  actor: ActorContext,
  materialId: string
) {
  const existing = await db.trainingMaterial.findUnique({ where: { id: materialId } });
  if (!existing) throw new Error("Material not found.");

  await assertPermission(actor, "material:ingest", { divisionId: existing.divisionId });

  return db.$transaction(async (tx) => {
    const updated = await tx.trainingMaterial.update({
      where: { id: materialId },
      data: { status: "APPROVED" },
    });

    await tx.auditLog.create({
      data: {
        actorId: actor.id,
        actorEmail: actor.email,
        actorRole: actor.role,
        action: "GOVERNANCE_TRANSITION",
        entityType: "TrainingMaterial",
        entityId: updated.id,
        divisionId: updated.divisionId,
        cadre: actor.cadre,
        reason: `Approved training material "${updated.title}" for Learning Library and assessments`,
      },
    });

    return updated;
  });
}

/**
 * Two-stage LLM MCQ generation (generator + verification pass) strictly via
 * src/lib/adapters/llm.ts. Fails closed on missing keys or invalid Zod output.
 * ALL generated questions are saved as status: "DRAFT" with mandatory sourceChunkId.
 */
export async function generateDraftMcqsFromChunk(
  actor: ActorContext,
  input: { materialId: string; chunkId: string; count: number }
) {
  const material = await db.trainingMaterial.findUnique({
    where: { id: input.materialId },
    include: { competency: true },
  });
  if (!material) throw new Error("Training material not found.");

  await assertPermission(actor, "assessment:review", { divisionId: material.divisionId });

  const chunk = await db.materialChunk.findUnique({ where: { id: input.chunkId } });
  if (!chunk || chunk.materialId !== material.id) {
    throw new Error("Source chunk does not belong to the specified material.");
  }

  const adapter = resolveLLMAdapter();

  const generated = await adapter.generateStructured({
    systemPrompt:
      "You are an official statistical assessment SME. Generate rigorous 4-option MCQs strictly grounded ONLY in the provided source passage. Include Bloom's taxonomy tag and an explanation for EVERY option (correct and distractors). Never invent external facts.",
    userPrompt: `Competency: ${material.competency.code} (${material.competency.nameEn})\nGenerate ${input.count} MCQ item(s) as JSON { "items": [{ "stem", "options": [4 strings], "correctIndex": 0-3, "explanations": [4 strings], "bloomsLevel" }] }.\n\nSOURCE PASSAGE:\n${chunk.content}`,
    schema: generatedMcqSchema,
    temperature: 0.2,
  });

  // Second verification pass: checks grounding & distractor clarity before saving as DRAFT.
  const verified = await adapter.generateStructured({
    systemPrompt:
      "You are a strict psychometric verifier. Remove unsupported claims, ensure exactly one unambiguous correct option, and return the refined MCQ list strictly matching the schema.",
    userPrompt: `SOURCE PASSAGE:\n${chunk.content}\n\nCANDIDATE MCQS:\n${JSON.stringify(generated)}`,
    schema: generatedMcqSchema,
    temperature: 0.1,
  });

  const citationLabel = formatCitationLabel(material.fileName, {
    chunkIndex: chunk.chunkIndex,
    pageNumber: chunk.pageNumber ?? undefined,
    slideNumber: chunk.slideNumber ?? undefined,
    timestampRange: chunk.timestampRange ?? undefined,
  });

  return db.$transaction(async (tx) => {
    const savedItems = [];
    for (const item of verified.items) {
      const saved = await tx.questionBankItem.create({
        data: {
          competencyId: material.competencyId,
          sourceChunkId: chunk.id,
          stem: item.stem,
          options: item.options,
          correctIndex: item.correctIndex,
          explanations: item.explanations,
          bloomsLevel: item.bloomsLevel,
          status: "DRAFT",
          citationLabel,
        },
      });
      savedItems.push(saved);
    }

    await tx.auditLog.create({
      data: {
        actorId: actor.id,
        actorEmail: actor.email,
        actorRole: actor.role,
        action: "GOVERNANCE_TRANSITION",
        entityType: "QuestionBankItem",
        entityId: material.id,
        divisionId: material.divisionId,
        cadre: actor.cadre,
        reason: `Generated ${savedItems.length} DRAFT MCQ(s) via ${adapter.provider} from ${citationLabel}`,
      },
    });

    return { provider: adapter.provider, items: savedItems };
  });
}

export async function listQuestionBankForReview(actor: ActorContext) {
  await assertPermission(actor, "assessment:review", { divisionId: actor.divisionId });

  const where =
    actor.role === "ADMIN"
      ? {}
      : { sourceChunk: { material: { divisionId: actor.divisionId } } };

  const items = await db.questionBankItem.findMany({
    where,
    include: {
      competency: { select: { code: true, nameEn: true } },
      sourceChunk: {
        select: {
          content: true,
          material: { select: { title: true, fileName: true, divisionId: true } },
        },
      },
      verifiedBy: { select: { email: true } },
    },
    orderBy: [{ status: "asc" }, { createdAt: "desc" }],
  });

  return items.map((item) => ({
    id: item.id,
    competencyCode: item.competency.code,
    competencyName: item.competency.nameEn,
    stem: item.stem,
    options: parseStringArray(item.options),
    correctIndex: item.correctIndex,
    explanations: parseStringArray(item.explanations),
    bloomsLevel: item.bloomsLevel,
    status: item.status,
    citationLabel: item.citationLabel,
    sourceExcerpt: item.sourceChunk.content,
    verifiedByEmail: item.verifiedBy?.email ?? null,
    reviewNote: item.reviewNote,
  }));
}

export async function transitionQuestionStatus(
  actor: ActorContext,
  input: {
    questionId: string;
    nextStatus: QuestionStatus;
    reviewNote?: string;
    stem?: string;
  }
) {
  const existing = await db.questionBankItem.findUnique({
    where: { id: input.questionId },
    include: { sourceChunk: { include: { material: true } } },
  });
  if (!existing) throw new Error("Question not found.");

  await assertPermission(actor, "assessment:review", {
    divisionId: existing.sourceChunk.material.divisionId,
  });

  const isSameStatusEdit =
    existing.status === input.nextStatus &&
    (existing.status === "DRAFT" || existing.status === "APPROVED");

  if (!isSameStatusEdit && !canTransitionQuestionStatus(existing.status, input.nextStatus)) {
    throw new Error(
      `Invalid lifecycle transition: ${existing.status} -> ${input.nextStatus}.`
    );
  }

  if (existing.status !== "DRAFT" && existing.status !== "APPROVED" && input.stem && input.stem !== existing.stem) {
    throw new Error("Question stem may only be edited while in DRAFT or APPROVED status.");
  }

  return db.$transaction(async (tx) => {
    const updated = await tx.questionBankItem.update({
      where: { id: existing.id },
      data: {
        status: input.nextStatus,
        verifiedById: actor.id,
        reviewNote: input.reviewNote ?? existing.reviewNote,
        stem: input.stem ?? existing.stem,
      },
    });

    await tx.auditLog.create({
      data: {
        actorId: actor.id,
        actorEmail: actor.email,
        actorRole: actor.role,
        action: "GOVERNANCE_TRANSITION",
        entityType: "QuestionBankItem",
        entityId: updated.id,
        divisionId: existing.sourceChunk.material.divisionId,
        cadre: actor.cadre,
        reason:
          input.reviewNote ??
          (isSameStatusEdit
            ? `Updated ${existing.status} wording/review note`
            : `Transitioned ${existing.status} -> ${input.nextStatus}`),
        metadata: { from: existing.status, to: input.nextStatus, isSameStatusEdit },
      },
    });

    return updated;
  });
}

/**
 * Serves ONLY ACTIVE, SME-governed questions to learners.
 * DRAFT, APPROVED, and RETIRED questions can never leak into live assessments.
 */
export async function getActiveExamQuestions(actor: ActorContext) {
  await assertPermission(actor, "assessment:take", { ownerId: actor.id });

  const questions = await db.questionBankItem.findMany({
    where: { status: "ACTIVE" },
    include: { competency: { select: { code: true, nameEn: true } } },
    orderBy: { createdAt: "asc" },
  });

  return questions.map((q) => ({
    id: q.id,
    competencyCode: q.competency.code,
    bloomsLevel: q.bloomsLevel,
    stem: q.stem,
    options: parseStringArray(q.options),
    citationLabel: q.citationLabel,
  }));
}

export async function submitGovernedExam(
  actor: ActorContext,
  input: {
    title: string;
    autoSubmitted?: boolean;
    proctoringEvents?: ProctoringEvent[];
    answers: Array<{ questionId: string; selectedIndex: number }>;
  }
) {
  await assertPermission(actor, "assessment:take", { ownerId: actor.id });

  const proctoring = evaluateProctoringStatus(
    input.proctoringEvents ?? [],
    3,
    input.autoSubmitted ?? false
  );

  return db.$transaction(async (tx) => {
    const questionIds = input.answers.map((a) => a.questionId);
    const questions = await tx.questionBankItem.findMany({
      where: { id: { in: questionIds }, status: "ACTIVE" },
      include: { competency: { select: { id: true, code: true, validityMonths: true } } },
    });
    if (questions.length === 0) {
      throw new Error("No ACTIVE questions found for submission.");
    }

    const answerMap = new Map(input.answers.map((a) => [a.questionId, a.selectedIndex]));
    let correctCount = 0;

    const breakdown = questions.map((q) => {
      const selectedIndex = answerMap.get(q.id) ?? -1;
      const isCorrect = selectedIndex === q.correctIndex;
      if (isCorrect) correctCount += 1;
      return {
        questionId: q.id,
        competencyId: q.competencyId,
        selectedIndex,
        correctIndex: q.correctIndex,
        isCorrect,
        explanations: parseStringArray(q.explanations),
        citationLabel: q.citationLabel,
      };
    });

    const scorePercent = Number(((correctCount / questions.length) * 100).toFixed(1));
    const observedAt = new Date();
    const attempt = await tx.assessmentAttempt.create({
      data: {
        userId: actor.id,
        title: input.title,
        questionCount: questions.length,
        correctCount,
        scorePercent,
        responses: breakdown,
        proctored: true,
        violationCount: proctoring.violationCount,
        autoSubmitted: proctoring.status === "AUTO_SUBMITTED",
        proctoringEvents: input.proctoringEvents ?? [],
        proctoringStatus: proctoring.status,
        submittedAt: observedAt,
      },
    });

    const derivedEvidence: Array<{ competencyCode: string; derivedLevel: number; scorePercent: number }> = [];
    if (!proctoring.shouldWithholdEvidence) {
      const compScores = deriveCompetencyLevelsFromExam(
        breakdown.map((b) => ({ competencyId: b.competencyId, isCorrect: b.isCorrect })),
        new Map(
          (
            await tx.questionBankItem.groupBy({
              by: ["competencyId"],
              where: {
                status: "ACTIVE",
                competencyId: { in: Array.from(new Set(questions.map((q) => q.competencyId))) },
              },
              _count: { id: true },
            })
          ).map((row) => [row.competencyId, row._count.id])
        )
      );
      const compMeta = new Map(questions.map((q) => [q.competencyId, q.competency]));

      for (const cs of compScores) {
        const meta = compMeta.get(cs.competencyId);
        if (!meta) continue;
        await tx.competencyEvidence.create({
          data: {
            userId: actor.id,
            competencyId: cs.competencyId,
            source: "DIAGNOSTIC",
            level: cs.derivedLevel,
            weight: SOURCE_WEIGHTS.DIAGNOSTIC,
            confidence: SOURCE_BASE_CONFIDENCE.DIAGNOSTIC,
            referenceId: attempt.id,
            notes: `Proctored assessment "${input.title}" (${cs.correctCount}/${cs.questionCount}, ${cs.scorePercent}%) [${proctoring.status}]`,
            observedAt,
            expiresAt: computeExpiryDate(observedAt, meta.validityMonths),
          },
        });
        derivedEvidence.push({
          competencyCode: meta.code,
          derivedLevel: cs.derivedLevel,
          scorePercent: cs.scorePercent,
        });
      }
    }

    await tx.auditLog.create({
      data: {
        actorId: actor.id,
        actorEmail: actor.email,
        actorRole: actor.role,
        action: "ASSESSMENT_SUBMITTED",
        entityType: "AssessmentAttempt",
        entityId: attempt.id,
        divisionId: actor.divisionId,
        cadre: actor.cadre,
        reason: `Submitted proctored exam (${correctCount}/${questions.length}, ${scorePercent}%, proctoring=${proctoring.status}, violations=${proctoring.violationCount})`,
        metadata: {
          proctoringStatus: proctoring.status,
          violationCount: proctoring.violationCount,
          evidenceWithheld: proctoring.shouldWithholdEvidence,
          derivedEvidence,
        },
      },
    });

    return {
      attemptId: attempt.id,
      questionCount: questions.length,
      correctCount,
      scorePercent,
      proctoringStatus: proctoring.status,
      violationCount: proctoring.violationCount,
      autoSubmitted: proctoring.status === "AUTO_SUBMITTED",
      derivedEvidence,
      breakdown,
    };
  });
}

export async function getQuestionItemTelemetry(actor: ActorContext) {
  await assertPermission(actor, "assessment:review", { divisionId: actor.divisionId });

  const [allowedQuestions, attempts] = await Promise.all([
    actor.role === "TRAINER"
      ? db.questionBankItem.findMany({
          where: { sourceChunk: { material: { divisionId: actor.divisionId } } },
          select: { id: true },
        })
      : Promise.resolve(null),
    db.assessmentAttempt.findMany({
      select: { scorePercent: true, responses: true },
    }),
  ]);

  const allowedIds = allowedQuestions ? new Set(allowedQuestions.map((q) => q.id)) : null;

  const observations: ItemAttemptObservation[] = [];
  for (const attempt of attempts) {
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
        if (allowedIds && !allowedIds.has(entry.questionId)) continue;
        observations.push({
          questionId: entry.questionId,
          isCorrect: entry.isCorrect,
          totalScorePercent: attempt.scorePercent,
        });
      }
    }
  }

  return computeItemTelemetry(observations);
}
