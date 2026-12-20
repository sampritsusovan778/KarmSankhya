import { db } from "@/lib/db";
import { assertPermission, type ActorContext } from "@/modules/identity";
import {
  SOURCE_BASE_CONFIDENCE,
  SOURCE_WEIGHTS,
  computeExpiryDate,
  getUserGapReport,
} from "@/modules/competency";
import {
  generateConstraintAwareIdp,
  type CatalogCandidate,
  type CatalogItemUpsertInput,
  type SunbirdCatalogEvent,
  type TrainingBatchUpsertInput,
} from "./domain";

function toStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string");
}

export async function listCatalogItems(
  actor: ActorContext,
  sourceFilter?: "IGOT_KARMAYOGI" | "NSSTA_TPAC" | "OPEN_SOURCE" | "YOUTUBE_LECTURE"
) {
  await assertPermission(actor, "catalog:read", { ownerId: actor.id });

  const [items, enrollments] = await Promise.all([
    db.catalogItem.findMany({
      where: {
        isActive: true,
        ...(sourceFilter ? { source: sourceFilter } : {}),
      },
      include: {
        mappings: {
          include: {
            competency: {
              select: { id: true, code: true, nameEn: true, domain: true },
            },
          },
        },
        batches: {
          orderBy: { startDate: "asc" },
        },
      },
      orderBy: [{ resourceType: "asc" }, { source: "asc" }, { externalId: "asc" }],
    }),
    db.courseEnrollment.findMany({
      where: { userId: actor.id },
      select: { catalogItemId: true, status: true, completedAt: true },
    }),
  ]);

  const enrollByItem = new Map(enrollments.map((e) => [e.catalogItemId, e]));

  return items.map((item) => {
    const enroll = enrollByItem.get(item.id);
    return {
      id: item.id,
      externalId: item.externalId,
      source: item.source,
      resourceType: item.resourceType,
      resourceUrl: item.resourceUrl,
      youtubeVideoId: item.youtubeVideoId,
      titleEn: item.titleEn,
      titleHi: item.titleHi,
      provider: item.provider,
      description: item.description,
      durationHours: item.durationHours,
      difficultyLevel: item.difficultyLevel,
      prerequisiteCodes: toStringArray(item.prerequisiteCodes),
      deliveryFormat: item.deliveryFormat,
      mappings: item.mappings.map((m) => ({
        competencyId: m.competencyId,
        competencyCode: m.competency.code,
        competencyNameEn: m.competency.nameEn,
        grantsLevel: m.grantsLevel,
        taxonomyTag: m.taxonomyTag,
      })),
      batches: item.batches.map((b) => ({
        id: b.id,
        batchCode: b.batchCode,
        location: b.location,
        startDate: b.startDate.toISOString(),
        endDate: b.endDate.toISOString(),
        seatCapacity: b.seatCapacity,
        seatsBooked: b.seatsBooked,
        status: b.status,
      })),
      enrollmentStatus: enroll?.status ?? null,
    };
  });
}

export interface LibraryResourceItem {
  id: string;
  externalId: string;
  kind: "COURSE" | "TPAC_BATCH" | "LECTURE_VIDEO" | "STUDY_MATERIAL" | "APPROVED_UPLOAD";
  source: string;
  titleEn: string;
  titleHi: string;
  provider: string;
  description: string;
  durationHours: number | null;
  resourceUrl: string | null;
  youtubeVideoId: string | null;
  competencyCodes: string[];
  prerequisiteCodes: string[];
  enrollmentStatus: string | null;
  batches: Array<{
    id: string;
    batchCode: string;
    location: string;
    startDate: string;
    seatCapacity: number;
    seatsBooked: number;
    status: string;
  }>;
  chunks?: Array<{ id: string; chunkIndex: number; content: string; pageNumber: number | null }>;
}

/**
 * Unified Learning Library combining CatalogItem entries (iGOT, TPAC, YouTube lectures,
 * open-source manuals) and APPROVED Trainer-uploaded TrainingMaterial records.
 */
export async function listLibraryResources(
  actor: ActorContext,
  filters?: {
    competency?: string;
    tab?: "all" | "courses" | "lectures" | "materials";
    q?: string;
    item?: string;
  }
): Promise<{
  resources: LibraryResourceItem[];
  competencies: Array<{ code: string; nameEn: string }>;
}> {
  await assertPermission(actor, "catalog:read", { ownerId: actor.id });

  const [catalogItems, approvedMaterials, competencies] = await Promise.all([
    listCatalogItems(actor),
    db.trainingMaterial.findMany({
      where: { status: "APPROVED" },
      include: {
        competency: { select: { code: true, nameEn: true } },
        uploadedBy: { select: { fullName: true } },
        chunks: {
          orderBy: { chunkIndex: "asc" },
          take: 10,
          select: { id: true, chunkIndex: true, content: true, pageNumber: true },
        },
      },
      orderBy: { createdAt: "desc" },
    }),
    db.competency.findMany({
      where: { isActive: true },
      select: { code: true, nameEn: true },
      orderBy: { code: "asc" },
    }),
  ]);

  let resources: LibraryResourceItem[] = [
    ...catalogItems.map((c) => ({
      id: c.id,
      externalId: c.externalId,
      kind: c.resourceType,
      source: c.source,
      titleEn: c.titleEn,
      titleHi: c.titleHi,
      provider: c.provider,
      description: c.description,
      durationHours: c.durationHours,
      resourceUrl: c.resourceUrl,
      youtubeVideoId: c.youtubeVideoId,
      competencyCodes: c.mappings.map((m) => m.competencyCode),
      prerequisiteCodes: c.prerequisiteCodes,
      enrollmentStatus: c.enrollmentStatus,
      batches: c.batches.map((b) => ({
        id: b.id,
        batchCode: b.batchCode,
        location: b.location,
        startDate: b.startDate,
        seatCapacity: b.seatCapacity,
        seatsBooked: b.seatsBooked,
        status: b.status,
      })),
    })),
    ...approvedMaterials.map((m) => ({
      id: m.id,
      externalId: `MAT-${m.id.slice(-6).toUpperCase()}`,
      kind: "APPROVED_UPLOAD" as const,
      source: `NSSTA_${m.sourceType}`,
      titleEn: m.title,
      titleHi: m.title,
      provider: m.uploadedBy.fullName,
      description: `${m.fileName} · ${m.chunkCount} provenance chunk(s) approved for official reference.`,
      durationHours: null,
      resourceUrl: null,
      youtubeVideoId: null,
      competencyCodes: [m.competency.code],
      prerequisiteCodes: [],
      enrollmentStatus: null,
      batches: [],
      chunks: m.chunks,
    })),
  ];

  const tab = filters?.tab ?? "all";
  if (tab === "courses") {
    resources = resources.filter((r) => r.kind === "COURSE" || r.kind === "TPAC_BATCH");
  } else if (tab === "lectures") {
    resources = resources.filter((r) => r.kind === "LECTURE_VIDEO");
  } else if (tab === "materials") {
    resources = resources.filter((r) => r.kind === "STUDY_MATERIAL" || r.kind === "APPROVED_UPLOAD");
  }

  if (filters?.competency) {
    const code = filters.competency.trim().toUpperCase();
    resources = resources.filter((r) => r.competencyCodes.includes(code));
  }

  if (filters?.item) {
    const target = filters.item.trim().toUpperCase();
    resources = resources.filter((r) => r.externalId.toUpperCase() === target);
  }

  if (filters?.q) {
    const q = filters.q.trim().toLowerCase();
    resources = resources.filter(
      (r) =>
        r.titleEn.toLowerCase().includes(q) ||
        r.description.toLowerCase().includes(q) ||
        r.externalId.toLowerCase().includes(q) ||
        r.competencyCodes.some((c) => c.toLowerCase().includes(q))
    );
  }

  return { resources, competencies };
}

export async function getActiveIdpPlan(actor: ActorContext, targetUserId?: string) {
  const subjectId = targetUserId ?? actor.id;
  const subject = await db.user.findUnique({
    where: { id: subjectId },
    include: { division: true },
  });
  if (!subject) {
    throw new Error("Target official not found.");
  }

  await assertPermission(actor, "catalog:read", {
    ownerId: subject.id,
    divisionId: subject.divisionId,
    cadre: subject.cadre,
  });

  const [plan, gapReport] = await Promise.all([
    db.idpPlan.findFirst({
      where: { userId: subject.id, isActive: true },
      orderBy: { generatedAt: "desc" },
      include: {
        items: {
          orderBy: { sequenceOrder: "asc" },
          include: {
            catalogItem: {
              select: {
                id: true,
                externalId: true,
                source: true,
                titleEn: true,
                titleHi: true,
                durationHours: true,
                provider: true,
                deliveryFormat: true,
                prerequisiteCodes: true,
                batches: {
                  orderBy: { startDate: "asc" },
                  take: 1,
                },
              },
            },
          },
        },
      },
    }),
    getUserGapReport(actor, subject.id),
  ]);

  if (!plan) return null;

  const gapByCode = new Map(gapReport.summary.items.map((g) => [g.competencyCode, g]));

  return {
    id: plan.id,
    weeklyHourBudget: plan.weeklyHourBudget,
    horizonWeeks: plan.horizonWeeks,
    totalPlannedHours: plan.totalPlannedHours,
    generatedAt: plan.generatedAt.toISOString(),
    items: plan.items.map((item) => {
      const gap = gapByCode.get(item.targetCompetency);
      const nextBatch = item.catalogItem.batches[0];
      return {
        id: item.id,
        catalogItemId: item.catalogItemId,
        externalId: item.catalogItem.externalId,
        source: item.catalogItem.source,
        titleEn: item.catalogItem.titleEn,
        titleHi: item.catalogItem.titleHi,
        provider: item.catalogItem.provider,
        durationHours: item.catalogItem.durationHours,
        deliveryFormat: item.catalogItem.deliveryFormat,
        prerequisiteCodes: toStringArray(item.catalogItem.prerequisiteCodes),
        sequenceOrder: item.sequenceOrder,
        scheduledWeekStart: item.scheduledWeekStart,
        scheduledWeekEnd: item.scheduledWeekEnd,
        targetCompetency: item.targetCompetency,
        gapJustification: item.gapJustification,
        priority: gap?.priority ?? "MEDIUM",
        needsDiagnostic: gap?.needsDiagnostic ?? false,
        batchSummary: nextBatch
          ? `${nextBatch.batchCode} (${nextBatch.startDate.toISOString().slice(0, 10)}, ${Math.max(0, nextBatch.seatCapacity - nextBatch.seatsBooked)} open)`
          : null,
        status: item.status,
        completedAt: item.completedAt ? item.completedAt.toISOString() : null,
      };
    }),
  };
}

export async function generateAndSaveIdp(
  actor: ActorContext,
  input: { weeklyHourBudget: number; horizonWeeks: number }
) {
  await assertPermission(actor, "catalog:read", { ownerId: actor.id });

  const gapReport = await getUserGapReport(actor, actor.id);
  const [catalogRows, completedRows] = await Promise.all([
    db.catalogItem.findMany({
      where: {
        isActive: true,
        resourceType: { in: ["COURSE", "TPAC_BATCH"] },
      },
      include: {
        mappings: {
          include: { competency: { select: { code: true } } },
        },
        batches: {
          orderBy: { startDate: "asc" },
        },
      },
    }),
    db.courseEnrollment.findMany({
      where: { userId: actor.id, status: "COMPLETED" },
      select: { catalogItemId: true },
    }),
  ]);

  const candidates: CatalogCandidate[] = catalogRows.map((c) => ({
    id: c.id,
    externalId: c.externalId,
    source: c.source,
    resourceType: c.resourceType,
    titleEn: c.titleEn,
    durationHours: c.durationHours,
    difficultyLevel: c.difficultyLevel,
    prerequisiteCodes: toStringArray(c.prerequisiteCodes),
    batches: c.batches.map((b) => ({
      batchCode: b.batchCode,
      location: b.location,
      startDate: b.startDate.toISOString(),
      endDate: b.endDate.toISOString(),
      seatCapacity: b.seatCapacity,
      seatsBooked: b.seatsBooked,
      status: b.status,
    })),
    mappings: c.mappings.map((m) => ({
      competencyId: m.competencyId,
      competencyCode: m.competency.code,
      grantsLevel: m.grantsLevel,
    })),
  }));

  const completedIds = new Set(completedRows.map((r) => r.catalogItemId));
  const proposal = generateConstraintAwareIdp(gapReport.summary.items, candidates, {
    weeklyHourBudget: input.weeklyHourBudget,
    horizonWeeks: input.horizonWeeks,
    completedCatalogIds: completedIds,
  });

  const savedPlan = await db.$transaction(async (tx) => {
    await tx.idpPlan.updateMany({
      where: { userId: actor.id, isActive: true },
      data: { isActive: false },
    });

    const created = await tx.idpPlan.create({
      data: {
        userId: actor.id,
        weeklyHourBudget: proposal.weeklyHourBudget,
        horizonWeeks: proposal.horizonWeeks,
        totalPlannedHours: proposal.totalPlannedHours,
        isActive: true,
        items: {
          create: proposal.items.map((item) => ({
            catalogItemId: item.catalogItemId,
            sequenceOrder: item.sequenceOrder,
            scheduledWeekStart: item.scheduledWeekStart,
            scheduledWeekEnd: item.scheduledWeekEnd,
            targetCompetency: item.targetCompetency,
            gapJustification: item.gapJustification,
            status: "RECOMMENDED",
          })),
        },
      },
    });

    await tx.auditLog.create({
      data: {
        actorId: actor.id,
        actorEmail: actor.email,
        actorRole: actor.role,
        action: "GOVERNANCE_TRANSITION",
        entityType: "IdpPlan",
        entityId: created.id,
        divisionId: actor.divisionId,
        cadre: actor.cadre,
        reason: `Generated logical IDP (${proposal.items.length} items, ${proposal.totalPlannedHours}h / ${proposal.totalBudgetHours}h budget)`,
      },
    });

    return created;
  });

  return { planId: savedPlan.id, proposal };
}

/**
 * Allows an OFFICIAL to enroll in their own RECOMMENDED IDP item (creates CourseEnrollment
 * with status: "ENROLLED"). Never grants COURSE_COMPLETION evidence.
 */
export async function enrollInIdpCourse(
  actor: ActorContext,
  input: { catalogItemId: string; idpItemId?: string }
) {
  await assertPermission(actor, "catalog:read", { ownerId: actor.id });

  return db.$transaction(async (tx) => {
    const course = await tx.catalogItem.findUnique({ where: { id: input.catalogItemId } });
    if (!course) throw new Error("Catalog item not found.");

    const enrollment = await tx.courseEnrollment.upsert({
      where: {
        userId_catalogItemId: {
          userId: actor.id,
          catalogItemId: course.id,
        },
      },
      update: { status: "ENROLLED" },
      create: {
        userId: actor.id,
        catalogItemId: course.id,
        status: "ENROLLED",
        progressPct: 0,
      },
    });

    if (input.idpItemId) {
      await tx.idpItem.updateMany({
        where: {
          id: input.idpItemId,
          idpPlan: { userId: actor.id },
          status: "RECOMMENDED",
        },
        data: { status: "ENROLLED" },
      });
    }

    await tx.auditLog.create({
      data: {
        actorId: actor.id,
        actorEmail: actor.email,
        actorRole: actor.role,
        action: "GOVERNANCE_TRANSITION",
        entityType: "CourseEnrollment",
        entityId: enrollment.id,
        divisionId: actor.divisionId,
        cadre: actor.cadre,
        reason: `Enrolled in ${course.externalId} (${course.titleEn})`,
      },
    });

    return { enrollmentId: enrollment.id, status: enrollment.status };
  });
}

export async function completeCatalogCourse(
  actor: ActorContext,
  input: { catalogItemId: string; idpItemId?: string; targetUserId?: string }
) {
  const subjectId = input.targetUserId ?? actor.id;
  const subject = await db.user.findUnique({
    where: { id: subjectId },
    select: { id: true, divisionId: true, cadre: true },
  });
  if (!subject) {
    throw new Error("Target official not found.");
  }

  await assertPermission(actor, "assessment:review", {
    divisionId: subject.divisionId,
    cadre: subject.cadre,
  });

  return db.$transaction(async (tx) => {
    const course = await tx.catalogItem.findUnique({
      where: { id: input.catalogItemId },
      include: {
        mappings: {
          include: { competency: { select: { id: true, code: true, validityMonths: true } } },
        },
      },
    });
    if (!course) {
      throw new Error("Catalog item not found.");
    }

    const now = new Date();
    const createdEvidenceIds: string[] = [];

    for (const mapping of course.mappings) {
      const ev = await tx.competencyEvidence.create({
        data: {
          userId: subject.id,
          competencyId: mapping.competencyId,
          source: "COURSE_COMPLETION",
          level: mapping.grantsLevel,
          weight: SOURCE_WEIGHTS.COURSE_COMPLETION,
          confidence: SOURCE_BASE_CONFIDENCE.COURSE_COMPLETION,
          verifiedById: actor.id,
          referenceId: course.externalId,
          notes: `Verified completion (${course.source}): ${course.titleEn} (${course.externalId})`,
          observedAt: now,
          expiresAt: computeExpiryDate(now, mapping.competency.validityMonths),
        },
      });
      createdEvidenceIds.push(ev.id);
    }

    await tx.courseEnrollment.upsert({
      where: {
        userId_catalogItemId: {
          userId: subject.id,
          catalogItemId: course.id,
        },
      },
      update: {
        status: "COMPLETED",
        progressPct: 100,
        completedAt: now,
        evidenceId: createdEvidenceIds[0] ?? null,
      },
      create: {
        userId: subject.id,
        catalogItemId: course.id,
        status: "COMPLETED",
        progressPct: 100,
        completedAt: now,
        evidenceId: createdEvidenceIds[0] ?? null,
      },
    });

    if (input.idpItemId) {
      await tx.idpItem.updateMany({
        where: { id: input.idpItemId, idpPlan: { userId: subject.id } },
        data: { status: "COMPLETED", completedAt: now },
      });
    } else {
      await tx.idpItem.updateMany({
        where: { catalogItemId: course.id, idpPlan: { userId: subject.id } },
        data: { status: "COMPLETED", completedAt: now },
      });
    }

    await tx.auditLog.create({
      data: {
        actorId: actor.id,
        actorEmail: actor.email,
        actorRole: actor.role,
        action: "ASSESSMENT_SUBMITTED",
        entityType: "CourseEnrollment",
        entityId: course.externalId,
        divisionId: subject.divisionId,
        cadre: subject.cadre,
        reason: `Verified completion of ${course.externalId} for user ${subject.id}; appended ${createdEvidenceIds.length} COURSE_COMPLETION ledger entries.`,
        metadata: { externalId: course.externalId, targetUserId: subject.id, evidenceIds: createdEvidenceIds },
      },
    });

    return {
      catalogItemId: course.id,
      externalId: course.externalId,
      evidenceAppended: createdEvidenceIds.length,
    };
  });
}

export async function ingestIgotWebhookEvent(event: SunbirdCatalogEvent) {
  const existingRun = await db.syncRunLog.findUnique({
    where: { idempotencyKey: event.idempotencyKey },
  });
  if (existingRun) {
    return { deduplicated: true, runLogId: existingRun.id, itemsUpserted: existingRun.itemsUpserted };
  }

  return db.$transaction(async (tx) => {
    const competencies = await tx.competency.findMany({ select: { id: true, code: true } });
    const compByCode = new Map(competencies.map((c) => [c.code, c.id]));

    if (event.eventType === "COURSE_COMPLETED") {
      let processed = 0;
      for (const compEvt of event.completions) {
        const user = await tx.user.findUnique({ where: { employeeCode: compEvt.employeeCode } });
        const course = await tx.catalogItem.findUnique({
          where: { externalId: compEvt.externalId },
          include: {
            mappings: {
              include: { competency: { select: { id: true, validityMonths: true } } },
            },
          },
        });
        if (!user || !course) continue;

        const completedAt = compEvt.completedAt ? new Date(compEvt.completedAt) : new Date();
        let firstEvidenceId: string | null = null;
        for (const mapping of course.mappings) {
          const ev = await tx.competencyEvidence.create({
            data: {
              userId: user.id,
              competencyId: mapping.competencyId,
              source: "COURSE_COMPLETION",
              level: mapping.grantsLevel,
              weight: SOURCE_WEIGHTS.COURSE_COMPLETION,
              confidence: SOURCE_BASE_CONFIDENCE.COURSE_COMPLETION,
              referenceId: `${event.idempotencyKey}:${course.externalId}`,
              notes: `iGOT webhook completion: ${course.titleEn} (${course.externalId})`,
              observedAt: completedAt,
              expiresAt: computeExpiryDate(completedAt, mapping.competency.validityMonths),
            },
          });
          if (!firstEvidenceId) firstEvidenceId = ev.id;
        }

        await tx.courseEnrollment.upsert({
          where: { userId_catalogItemId: { userId: user.id, catalogItemId: course.id } },
          update: { status: "COMPLETED", progressPct: 100, completedAt, evidenceId: firstEvidenceId },
          create: {
            userId: user.id,
            catalogItemId: course.id,
            status: "COMPLETED",
            progressPct: 100,
            completedAt,
            evidenceId: firstEvidenceId,
          },
        });

        await tx.idpItem.updateMany({
          where: { catalogItemId: course.id, idpPlan: { userId: user.id } },
          data: { status: "COMPLETED", completedAt },
        });
        await tx.auditLog.create({
          data: {
            actorEmail: `webhook:${event.source}`,
            action: "ASSESSMENT_SUBMITTED",
            entityType: "CourseEnrollment",
            entityId: course.externalId,
            divisionId: user.divisionId,
            cadre: user.cadre,
            reason: `Webhook COURSE_COMPLETED for ${user.employeeCode} (${course.externalId})`,
          },
        });
        processed += 1;
      }

      const log = await tx.syncRunLog.create({
        data: {
          source: event.source,
          idempotencyKey: event.idempotencyKey,
          status: "COMPLETED",
          itemsReceived: event.completions.length,
          itemsUpserted: processed,
          completedAt: new Date(),
        },
      });
      return { deduplicated: false, runLogId: log.id, itemsUpserted: processed };
    }

    let itemsUpserted = 0;
    for (const item of event.items) {
      const saved = await tx.catalogItem.upsert({
        where: { externalId: item.externalId },
        update: {
          titleEn: item.titleEn,
          titleHi: item.titleHi ?? item.titleEn,
          provider: item.provider,
          description: item.description,
          durationHours: item.durationHours,
          difficultyLevel: item.difficultyLevel,
          prerequisiteCodes: item.prerequisiteCodes,
          deliveryFormat: item.deliveryFormat,
          lastSyncedAt: new Date(),
        },
        create: {
          externalId: item.externalId,
          source: event.source,
          resourceType: event.eventType === "BATCH_UPSERT" ? "TPAC_BATCH" : "COURSE",
          titleEn: item.titleEn,
          titleHi: item.titleHi ?? item.titleEn,
          provider: item.provider,
          description: item.description,
          durationHours: item.durationHours,
          difficultyLevel: item.difficultyLevel,
          prerequisiteCodes: item.prerequisiteCodes,
          deliveryFormat: item.deliveryFormat,
          lastSyncedAt: new Date(),
        },
      });
      itemsUpserted += 1;

      for (const mapping of item.competencyMappings) {
        const competencyId = compByCode.get(mapping.competencyCode);
        if (!competencyId) continue;
        await tx.catalogCompetencyMap.upsert({
          where: {
            catalogItemId_competencyId: {
              catalogItemId: saved.id,
              competencyId,
            },
          },
          update: {
            grantsLevel: mapping.grantsLevel,
            taxonomyTag: mapping.taxonomyTag,
          },
          create: {
            catalogItemId: saved.id,
            competencyId,
            grantsLevel: mapping.grantsLevel,
            taxonomyTag: mapping.taxonomyTag,
          },
        });
      }
    }

    const log = await tx.syncRunLog.create({
      data: {
        source: event.source,
        idempotencyKey: event.idempotencyKey,
        status: "COMPLETED",
        itemsReceived: event.items.length,
        itemsUpserted,
        completedAt: new Date(),
      },
    });

    return { deduplicated: false, runLogId: log.id, itemsUpserted };
  });
}

export async function enqueueCatalogReconciliation(actor: ActorContext) {
  await assertPermission(actor, "catalog:manage");

  return db.$transaction(async (tx) => {
    const job = await tx.jobQueue.create({
      data: {
        queueName: "catalog-reconciliation",
        jobType: "IGOT_RECONCILE",
        dedupeKey: `reconcile-${new Date().toISOString().slice(0, 16)}-${Math.random().toString(36).slice(2, 6)}`,
        payload: { triggeredBy: actor.email, source: "IGOT_KARMAYOGI" },
        status: "PENDING",
      },
    });

    await tx.auditLog.create({
      data: {
        actorId: actor.id,
        actorEmail: actor.email,
        actorRole: actor.role,
        action: "GOVERNANCE_TRANSITION",
        entityType: "JobQueue",
        entityId: job.id,
        divisionId: actor.divisionId,
        cadre: actor.cadre,
        reason: "Enqueued manual iGOT catalog reconciliation job",
      },
    });

    return job;
  });
}

export async function listSyncHistory(actor: ActorContext) {
  await assertPermission(actor, "catalog:manage");
  const [runs, jobs] = await Promise.all([
    db.syncRunLog.findMany({ take: 20, orderBy: { startedAt: "desc" } }),
    db.jobQueue.findMany({
      where: {
        queueName: { in: ["catalog-reconciliation", "material-ingestion"] },
      },
      take: 25,
      orderBy: { createdAt: "desc" },
    }),
  ]);
  return { runs, jobs };
}

export async function createOrUpdateCatalogItem(
  actor: ActorContext,
  input: CatalogItemUpsertInput
) {
  await assertPermission(actor, "catalog:manage");

  return db.$transaction(async (tx) => {
    const competency = await tx.competency.findUnique({
      where: { id: input.competencyId },
      select: { id: true, code: true },
    });
    if (!competency) {
      throw new Error("Selected competency not found.");
    }

    const existing = await tx.catalogItem.findUnique({
      where: { externalId: input.externalId },
      select: { id: true },
    });

    const item = await tx.catalogItem.upsert({
      where: { externalId: input.externalId },
      update: {
        source: input.source,
        resourceType: input.resourceType,
        titleEn: input.titleEn,
        titleHi: input.titleHi ?? input.titleEn,
        provider: input.provider,
        description: input.description,
        durationHours: input.durationHours,
        difficultyLevel: input.difficultyLevel,
        deliveryFormat: input.deliveryFormat,
        resourceUrl: input.resourceUrl ?? null,
        youtubeVideoId: input.youtubeVideoId ?? null,
        isActive: true,
      },
      create: {
        externalId: input.externalId,
        source: input.source,
        resourceType: input.resourceType,
        titleEn: input.titleEn,
        titleHi: input.titleHi ?? input.titleEn,
        provider: input.provider,
        description: input.description,
        durationHours: input.durationHours,
        difficultyLevel: input.difficultyLevel,
        deliveryFormat: input.deliveryFormat,
        resourceUrl: input.resourceUrl ?? null,
        youtubeVideoId: input.youtubeVideoId ?? null,
        prerequisiteCodes: [],
        isActive: true,
      },
    });

    await tx.catalogCompetencyMap.upsert({
      where: {
        catalogItemId_competencyId: {
          catalogItemId: item.id,
          competencyId: competency.id,
        },
      },
      update: {
        grantsLevel: input.grantsLevel,
        taxonomyTag: `ADMIN:${competency.code}`,
      },
      create: {
        catalogItemId: item.id,
        competencyId: competency.id,
        grantsLevel: input.grantsLevel,
        taxonomyTag: `ADMIN:${competency.code}`,
      },
    });

    await tx.auditLog.create({
      data: {
        actorId: actor.id,
        actorEmail: actor.email,
        actorRole: actor.role,
        action: "GOVERNANCE_TRANSITION",
        entityType: "CatalogItem",
        entityId: item.id,
        divisionId: actor.divisionId,
        cadre: actor.cadre,
        reason: existing
          ? `Updated catalog resource ${item.externalId}`
          : `Published catalog resource ${item.externalId}`,
        metadata: {
          source: item.source,
          resourceType: item.resourceType,
          competencyCode: competency.code,
          grantsLevel: input.grantsLevel,
        },
      },
    });

    return item;
  });
}

export async function createOrUpdateTrainingBatch(
  actor: ActorContext,
  input: TrainingBatchUpsertInput
) {
  await assertPermission(actor, "catalog:manage");

  return db.$transaction(async (tx) => {
    const course = await tx.catalogItem.findUnique({
      where: { id: input.catalogItemId },
      select: { id: true, externalId: true },
    });
    if (!course) {
      throw new Error("Referenced catalog course not found.");
    }

    const existing = await tx.trainingBatch.findUnique({
      where: { batchCode: input.batchCode },
      select: { id: true },
    });

    const batch = await tx.trainingBatch.upsert({
      where: { batchCode: input.batchCode },
      update: {
        catalogItemId: course.id,
        location: input.location,
        startDate: new Date(input.startDate),
        endDate: new Date(input.endDate),
        seatCapacity: input.seatCapacity,
        seatsBooked: input.seatsBooked,
        status: input.status,
      },
      create: {
        catalogItemId: course.id,
        batchCode: input.batchCode,
        location: input.location,
        startDate: new Date(input.startDate),
        endDate: new Date(input.endDate),
        seatCapacity: input.seatCapacity,
        seatsBooked: input.seatsBooked,
        status: input.status,
      },
    });

    await tx.auditLog.create({
      data: {
        actorId: actor.id,
        actorEmail: actor.email,
        actorRole: actor.role,
        action: "GOVERNANCE_TRANSITION",
        entityType: "TrainingBatch",
        entityId: batch.id,
        divisionId: actor.divisionId,
        cadre: actor.cadre,
        reason: existing
          ? `Updated TPAC batch ${batch.batchCode}`
          : `Scheduled TPAC batch ${batch.batchCode}`,
        metadata: {
          catalogExternalId: course.externalId,
          seatCapacity: batch.seatCapacity,
          seatsBooked: batch.seatsBooked,
          status: batch.status,
        },
      },
    });

    return batch;
  });
}
