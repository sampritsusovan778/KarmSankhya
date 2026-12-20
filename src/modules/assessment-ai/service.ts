import { db } from "@/lib/db";
import { resolveLLMAdapter } from "@/lib/adapters/llm";
import { formatCitationLabel, parseDocumentBuffer, parseTextMaterial } from "@/lib/parsers";
import {
  assertPermission,
  isNsstaTrainer,
  type ActorContext,
} from "@/modules/identity";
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
  isAttemptOvertime,
  resolveNextProctoringStatus,
  shuffleQuestionIds,
  type AttemptResolutionDecision,
  type BloomsLevel,
  type ItemAttemptObservation,
  type ProctoringEvent,
  type ProctoringEventType,
  type QuestionStatus,
} from "./domain";

function parseStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string");
}

export async function listTrainingMaterials(actor: ActorContext) {
  await assertPermission(actor, "competency:read", { ownerId: actor.id });

  const where =
    actor.role === "ADMIN" || isNsstaTrainer(actor)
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
    actor.role === "ADMIN" || isNsstaTrainer(actor)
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
    options?: string[];
    correctIndex?: number;
    explanations?: string[];
    bloomsLevel?: BloomsLevel;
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

  const hasContentEdit =
    input.stem !== undefined ||
    input.options !== undefined ||
    input.correctIndex !== undefined ||
    input.explanations !== undefined ||
    input.bloomsLevel !== undefined;

  if (existing.status !== "DRAFT" && existing.status !== "APPROVED" && hasContentEdit) {
    throw new Error("Question content may only be edited while in DRAFT or APPROVED status.");
  }

  return db.$transaction(async (tx) => {
    const updated = await tx.questionBankItem.update({
      where: { id: existing.id },
      data: {
        status: input.nextStatus,
        verifiedById: actor.id,
        reviewNote: input.reviewNote ?? existing.reviewNote,
        stem: input.stem ?? existing.stem,
        ...(input.options !== undefined ? { options: input.options } : {}),
        ...(input.correctIndex !== undefined ? { correctIndex: input.correctIndex } : {}),
        ...(input.explanations !== undefined ? { explanations: input.explanations } : {}),
        ...(input.bloomsLevel !== undefined ? { bloomsLevel: input.bloomsLevel } : {}),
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
            ? `Updated ${existing.status} content/review note`
            : `Transitioned ${existing.status} -> ${input.nextStatus}`),
        metadata: { from: existing.status, to: input.nextStatus, isSameStatusEdit, hasContentEdit },
      },
    });

    return updated;
  });
}

export async function createManualDraftMcq(
  actor: ActorContext,
  input: {
    sourceChunkId: string;
    competencyId: string;
    stem: string;
    options: string[];
    correctIndex: number;
    explanations: string[];
    bloomsLevel: BloomsLevel;
    reviewNote?: string;
  }
) {
  const chunk = await db.materialChunk.findUnique({
    where: { id: input.sourceChunkId },
    include: { material: true },
  });
  if (!chunk) {
    throw new Error("Source chunk not found.");
  }

  await assertPermission(actor, "assessment:review", {
    divisionId: chunk.material.divisionId,
  });

  const citationLabel = chunk.pageNumber
    ? `${chunk.material.fileName} (p. ${chunk.pageNumber})`
    : chunk.slideNumber
      ? `${chunk.material.fileName} (slide ${chunk.slideNumber})`
      : chunk.timestampRange
        ? `${chunk.material.fileName} [${chunk.timestampRange}]`
        : `${chunk.material.fileName} (chunk ${chunk.chunkIndex + 1})`;

  return db.$transaction(async (tx) => {
    const created = await tx.questionBankItem.create({
      data: {
        competencyId: input.competencyId,
        sourceChunkId: chunk.id,
        stem: input.stem,
        options: input.options,
        correctIndex: input.correctIndex,
        explanations: input.explanations,
        bloomsLevel: input.bloomsLevel,
        status: "DRAFT",
        citationLabel,
        reviewNote: input.reviewNote ?? "Manually authored DRAFT MCQ",
      },
    });

    await tx.auditLog.create({
      data: {
        actorId: actor.id,
        actorEmail: actor.email,
        actorRole: actor.role,
        action: "GOVERNANCE_TRANSITION",
        entityType: "QuestionBankItem",
        entityId: created.id,
        divisionId: chunk.material.divisionId,
        cadre: actor.cadre,
        reason: input.reviewNote ?? "Manually authored grounded DRAFT MCQ",
        metadata: { from: null, to: "DRAFT", sourceChunkId: chunk.id },
      },
    });

    return created;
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
        proctoringEvents: JSON.parse(JSON.stringify(input.proctoringEvents ?? [])),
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
    actor.role === "TRAINER" && !isNsstaTrainer(actor)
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

function parseJsonStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string");
}

function parseProctoringEventsArray(value: unknown): ProctoringEvent[] {
  if (!Array.isArray(value)) return [];
  const out: ProctoringEvent[] = [];
  for (const item of value) {
    if (
      item !== null &&
      typeof item === "object" &&
      "type" in item &&
      "timestamp" in item &&
      typeof item.type === "string" &&
      typeof item.timestamp === "string"
    ) {
      out.push({
        type: item.type as ProctoringEventType,
        timestamp: item.timestamp,
        detail:
          "detail" in item && typeof item.detail === "string"
            ? item.detail
            : "message" in item && typeof item.message === "string"
              ? item.message
              : "",
        message: "message" in item && typeof item.message === "string" ? item.message : undefined,
        strikeNumber:
          "strikeNumber" in item && typeof item.strikeNumber === "number"
            ? item.strikeNumber
            : undefined,
      });
    }
  }
  return out;
}

/**
 * Starts (or resumes an existing IN_PROGRESS) proctored assessment attempt:
 * - Persists server `startedAt`, `durationMinutes`, and shuffled `questionOrder`.
 * - Returns ONLY sanitized ACTIVE questions (NEVER exposes `correctIndex` or `explanations`).
 */
export async function startProctoredExamAttempt(
  actor: ActorContext,
  input: { title?: string; durationMinutes?: number }
) {
  await assertPermission(actor, "assessment:take", { ownerId: actor.id });

  const activeQuestions = await db.questionBankItem.findMany({
    where: { status: "ACTIVE" },
    include: { competency: { select: { code: true, nameEn: true } } },
    orderBy: { createdAt: "asc" },
  });

  if (activeQuestions.length === 0) {
    throw new Error("No ACTIVE assessment questions are currently published.");
  }

  const existing = await db.assessmentAttempt.findFirst({
    where: { userId: actor.id, status: "IN_PROGRESS" },
    orderBy: { startedAt: "desc" },
  });

  const qById = new Map(activeQuestions.map((q) => [q.id, q]));

  let attempt = existing;
  let orderedIds: string[] = [];

  if (existing) {
    const savedOrder = parseJsonStringArray(existing.questionOrder).filter((id) => qById.has(id));
    if (savedOrder.length > 0) {
      orderedIds = savedOrder;
    } else {
      orderedIds = shuffleQuestionIds(activeQuestions.map((q) => q.id));
    }
  } else {
    orderedIds = shuffleQuestionIds(activeQuestions.map((q) => q.id));
    const durationMinutes =
      input.durationMinutes ?? Math.max(5, orderedIds.length * 2);

    attempt = await db.$transaction(async (tx) => {
      const created = await tx.assessmentAttempt.create({
        data: {
          userId: actor.id,
          title: input.title ?? "SME-Governed Proctored Assessment",
          status: "IN_PROGRESS",
          startedAt: new Date(),
          durationMinutes,
          questionOrder: orderedIds,
          questionCount: orderedIds.length,
          correctCount: 0,
          scorePercent: 0,
          proctored: true,
          violationCount: 0,
          autoSubmitted: false,
          proctoringEvents: [],
          proctoringStatus: "CLEAN",
        },
      });

      await tx.auditLog.create({
        data: {
          actorId: actor.id,
          actorEmail: actor.email,
          actorRole: actor.role,
          action: "GOVERNANCE_TRANSITION",
          entityType: "AssessmentAttempt",
          entityId: created.id,
          divisionId: actor.divisionId,
          cadre: actor.cadre,
          reason: `Started proctored attempt (${orderedIds.length} shuffled questions, ${durationMinutes} min)`,
        },
      });

      return created;
    });
  }

  const sanitizedQuestions = orderedIds
    .map((id) => qById.get(id))
    .filter((q): q is NonNullable<typeof q> => q !== undefined)
    .map((q) => ({
      id: q.id,
      competencyCode: q.competency.code,
      bloomsLevel: q.bloomsLevel,
      stem: q.stem,
      options: parseStringArray(q.options),
      citationLabel: q.citationLabel,
    }));

  const elapsedSec = Math.max(
    0,
    Math.floor((Date.now() - attempt!.startedAt.getTime()) / 1000)
  );
  const remainingSeconds = Math.max(0, attempt!.durationMinutes * 60 - elapsedSec);

  return {
    attemptId: attempt!.id,
    title: attempt!.title,
    startedAt: attempt!.startedAt.toISOString(),
    durationMinutes: attempt!.durationMinutes,
    remainingSeconds,
    strikeCount: attempt!.violationCount,
    proctoringStatus: attempt!.proctoringStatus,
    questions: sanitizedQuestions,
  };
}

/**
 * Appends a structured proctoring violation event to an IN_PROGRESS attempt,
 * increments authoritative `violationCount` (strikeCount), and updates `proctoringStatus`.
 */
export async function logExamViolation(
  actor: ActorContext,
  input: {
    attemptId: string;
    type: ProctoringEventType;
    message: string;
    metadata?: Record<string, unknown>;
  }
) {
  await assertPermission(actor, "assessment:take", { ownerId: actor.id });

  return db.$transaction(async (tx) => {
    const attempt = await tx.assessmentAttempt.findUnique({
      where: { id: input.attemptId },
    });
    if (!attempt || attempt.userId !== actor.id) {
      throw new Error("Attempt not found or unauthorized.");
    }
    if (attempt.status !== "IN_PROGRESS") {
      return {
        attemptId: attempt.id,
        strikeCount: attempt.violationCount,
        proctoringStatus: attempt.proctoringStatus,
        shouldAutoSubmit: attempt.violationCount >= 3,
      };
    }

    const existingEvents = parseProctoringEventsArray(attempt.proctoringEvents);
    const nextStrikeNumber = existingEvents.length + 1;
    const newEvent: ProctoringEvent = {
      type: input.type,
      timestamp: new Date().toISOString(),
      detail: input.message,
      message: input.message,
      strikeNumber: nextStrikeNumber,
      metadata: input.metadata,
    };

    const allEvents = [...existingEvents, newEvent];
    const evalResult = evaluateProctoringStatus(allEvents, 3, false);

    const updated = await tx.assessmentAttempt.update({
      where: { id: attempt.id },
      data: {
        violationCount: evalResult.violationCount,
        proctoringStatus: evalResult.status,
        proctoringEvents: JSON.parse(JSON.stringify(allEvents)),
      },
    });

    await tx.auditLog.create({
      data: {
        actorId: actor.id,
        actorEmail: actor.email,
        actorRole: actor.role,
        action: "MANUAL_OVERRIDE",
        entityType: "AssessmentViolation",
        entityId: updated.id,
        divisionId: actor.divisionId,
        cadre: actor.cadre,
        reason: `Strike ${evalResult.violationCount}/3 (${input.type}): ${input.message}`,
      },
    });

    return {
      attemptId: updated.id,
      strikeCount: updated.violationCount,
      proctoringStatus: updated.proctoringStatus,
      shouldAutoSubmit: evalResult.violationCount >= 3,
      event: newEvent,
    };
  });
}

/**
 * Server-authoritative submission for an IN_PROGRESS attempt:
 * - Re-checks `now - startedAt <= durationMinutes + graceSeconds`.
 * - Grades strictly server-side.
 * - Marks AUTO_SUBMITTED if triggered by 3 strikes or timer expiry.
 */
export async function submitProctoredExamAttempt(
  actor: ActorContext,
  input: {
    attemptId?: string;
    title: string;
    reason?: string;
    autoSubmitted?: boolean;
    proctoringEvents?: ProctoringEvent[];
    answers: Array<{ questionId: string; selectedIndex: number }>;
  }
) {
  await assertPermission(actor, "assessment:take", { ownerId: actor.id });

  if (!input.attemptId) {
    return submitGovernedExam(actor, input);
  }

  return db.$transaction(async (tx) => {
    const attempt = await tx.assessmentAttempt.findUnique({
      where: { id: input.attemptId },
    });
    if (!attempt || attempt.userId !== actor.id) {
      throw new Error("Attempt not found or unauthorized.");
    }
    if (attempt.status !== "IN_PROGRESS") {
      throw new Error("This assessment attempt has already been submitted.");
    }

    const now = new Date();
    const timerCheck = isAttemptOvertime(attempt.startedAt, attempt.durationMinutes, now, 30);
    const persistedEvents = parseProctoringEventsArray(attempt.proctoringEvents);
    const mergedEvents = [...persistedEvents];
    if (timerCheck.isOvertime) {
      mergedEvents.push({
        type: "TIMER_EXPIRED",
        timestamp: now.toISOString(),
        detail: `Submitted after allowed window (${timerCheck.elapsedSeconds}s > ${timerCheck.allowedSeconds}s).`,
        message: "Server-side timer expired.",
        strikeNumber: mergedEvents.length + 1,
      });
    }

    const isAuto =
      Boolean(input.autoSubmitted) ||
      timerCheck.isOvertime ||
      input.reason === "MAX_STRIKES_AUTO_SUBMIT" ||
      mergedEvents.length >= 3;

    const proctoring = evaluateProctoringStatus(mergedEvents, 3, isAuto);

    const orderedIds = parseJsonStringArray(attempt.questionOrder);
    const questionIds = orderedIds.length > 0 ? orderedIds : input.answers.map((a) => a.questionId);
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
    const finalStatus = proctoring.status === "AUTO_SUBMITTED" ? "AUTO_SUBMITTED" : "SUBMITTED";

    await tx.assessmentAttempt.update({
      where: { id: attempt.id },
      data: {
        status: finalStatus,
        questionCount: questions.length,
        correctCount,
        scorePercent,
        responses: breakdown,
        violationCount: proctoring.violationCount,
        autoSubmitted: proctoring.status === "AUTO_SUBMITTED",
        proctoringEvents: JSON.parse(JSON.stringify(mergedEvents)),
        proctoringStatus: proctoring.status,
        submittedAt: now,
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
            notes: `Proctored assessment "${attempt.title}" (${cs.correctCount}/${cs.questionCount}, ${cs.scorePercent}%) [${proctoring.status}]`,
            observedAt: now,
            expiresAt: computeExpiryDate(now, meta.validityMonths),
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
        reason: `Submitted attempt ${attempt.id} (${correctCount}/${questions.length}, ${scorePercent}%, status=${proctoring.status}, overtime=${timerCheck.isOvertime})`,
        metadata: {
          proctoringStatus: proctoring.status,
          violationCount: proctoring.violationCount,
          overtime: timerCheck.isOvertime,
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
      overtimeFlagged: timerCheck.isOvertime,
      derivedEvidence,
      breakdown,
    };
  });
}

/**
 * Reviewer / Trainer / Admin monitoring query returning assessment attempts
 * with integrity status badge, strikeCount, and ordered violationLogs.
 */
export async function listAssessmentAttemptsForReview(actor: ActorContext) {
  await assertPermission(actor, "assessment:review", { divisionId: actor.divisionId });

  const where =
    actor.role === "ADMIN" || isNsstaTrainer(actor)
      ? {}
      : { user: { divisionId: actor.divisionId } };

  const attempts = await db.assessmentAttempt.findMany({
    where,
    include: {
      user: {
        select: {
          fullName: true,
          employeeCode: true,
          cadre: true,
          division: { select: { code: true } },
        },
      },
    },
    orderBy: [{ submittedAt: "desc" }, { startedAt: "desc" }],
    take: 50,
  });

  return attempts.map((a) => ({
    id: a.id,
    title: a.title,
    status: a.status,
    candidateName: a.user.fullName,
    employeeCode: a.user.employeeCode,
    divisionCode: a.user.division.code,
    cadre: a.user.cadre,
    scorePercent: a.scorePercent,
    correctCount: a.correctCount,
    questionCount: a.questionCount,
    strikeCount: a.violationCount,
    proctoringStatus: a.proctoringStatus,
    autoSubmitted: a.autoSubmitted,
    startedAt: a.startedAt.toISOString(),
    submittedAt: a.submittedAt ? a.submittedAt.toISOString() : null,
    violationLogs: parseProctoringEventsArray(a.proctoringEvents),
  }));
}

export async function resolveProctoredAttempt(
  actor: ActorContext,
  input: {
    attemptId: string;
    decision: AttemptResolutionDecision;
    reviewNote: string;
  }
) {
  const attempt = await db.assessmentAttempt.findUnique({
    where: { id: input.attemptId },
    include: {
      user: {
        select: { id: true, divisionId: true, cadre: true, fullName: true },
      },
    },
  });

  if (!attempt) {
    throw new Error("Assessment attempt not found.");
  }

  await assertPermission(actor, "assessment:review", {
    divisionId: attempt.user.divisionId,
  });

  const nextStatus = resolveNextProctoringStatus(attempt.proctoringStatus, input.decision);

  return db.$transaction(async (tx) => {
    const updated = await tx.assessmentAttempt.update({
      where: { id: attempt.id },
      data: { proctoringStatus: nextStatus },
      select: {
        id: true,
        proctoringStatus: true,
        scorePercent: true,
        userId: true,
      },
    });

    const derivedEvidence: Array<{
      competencyCode: string;
      derivedLevel: number;
      scorePercent: number;
    }> = [];

    if (input.decision === "APPROVE_CREDIT" && Array.isArray(attempt.responses)) {
      const existingEvidenceCount = await tx.competencyEvidence.count({
        where: { referenceId: attempt.id, source: "DIAGNOSTIC" },
      });

      if (existingEvidenceCount === 0) {
        const obs: Array<{ competencyId: string; isCorrect: boolean }> = [];
        for (const entry of attempt.responses) {
          if (
            entry !== null &&
            typeof entry === "object" &&
            "competencyId" in entry &&
            "isCorrect" in entry &&
            typeof entry.competencyId === "string" &&
            typeof entry.isCorrect === "boolean"
          ) {
            obs.push({
              competencyId: entry.competencyId,
              isCorrect: entry.isCorrect,
            });
          }
        }

        if (obs.length > 0) {
          const compIds = Array.from(new Set(obs.map((o) => o.competencyId)));
          const [activeCounts, competencies] = await Promise.all([
            tx.questionBankItem.groupBy({
              by: ["competencyId"],
              where: { status: "ACTIVE", competencyId: { in: compIds } },
              _count: { id: true },
            }),
            tx.competency.findMany({
              where: { id: { in: compIds } },
              select: { id: true, code: true, validityMonths: true },
            }),
          ]);

          const activeMap = new Map(activeCounts.map((r) => [r.competencyId, r._count.id]));
          const compMeta = new Map(competencies.map((c) => [c.id, c]));
          const compScores = deriveCompetencyLevelsFromExam(obs, activeMap);
          const now = new Date();

          for (const cs of compScores) {
            const meta = compMeta.get(cs.competencyId);
            if (!meta) continue;
            await tx.competencyEvidence.create({
              data: {
                userId: attempt.userId,
                competencyId: cs.competencyId,
                source: "DIAGNOSTIC",
                level: cs.derivedLevel,
                weight: SOURCE_WEIGHTS.DIAGNOSTIC,
                confidence: SOURCE_BASE_CONFIDENCE.DIAGNOSTIC,
                verifiedById: actor.id,
                referenceId: attempt.id,
                notes: `SME-approved proctored attempt "${attempt.title}" (${cs.correctCount}/${cs.questionCount}, ${cs.scorePercent}%) — ${input.reviewNote}`,
                observedAt: now,
                expiresAt: computeExpiryDate(now, meta.validityMonths),
              },
            });
            derivedEvidence.push({
              competencyCode: meta.code,
              derivedLevel: cs.derivedLevel,
              scorePercent: cs.scorePercent,
            });
          }
        }
      }
    }

    await tx.auditLog.create({
      data: {
        actorId: actor.id,
        actorEmail: actor.email,
        actorRole: actor.role,
        action: "GOVERNANCE_TRANSITION",
        entityType: "AssessmentAttempt",
        entityId: attempt.id,
        divisionId: attempt.user.divisionId,
        cadre: attempt.user.cadre,
        reason: input.reviewNote,
        metadata: {
          from: attempt.proctoringStatus,
          to: nextStatus,
          decision: input.decision,
          derivedEvidence,
        },
      },
    });

    return {
      attempt: updated,
      derivedEvidence,
    };
  });
}
