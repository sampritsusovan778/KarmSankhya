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
  type SunbirdCatalogEvent,
} from "./domain";

function toStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string");
}

export async function listCatalogItems(
  actor: ActorContext,
  sourceFilter?: "IGOT_KARMAYOGI" | "NSSTA_TPAC"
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
      orderBy: [{ source: "asc" }, { externalId: "asc" }],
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

  const plan = await db.idpPlan.findFirst({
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
            },
          },
        },
      },
    },
  });

  if (!plan) return null;

  return {
    id: plan.id,
    weeklyHourBudget: plan.weeklyHourBudget,
    horizonWeeks: plan.horizonWeeks,
    totalPlannedHours: plan.totalPlannedHours,
    generatedAt: plan.generatedAt.toISOString(),
    items: plan.items.map((item) => ({
      id: item.id,
      catalogItemId: item.catalogItemId,
      externalId: item.catalogItem.externalId,
      source: item.catalogItem.source,
      titleEn: item.catalogItem.titleEn,
      titleHi: item.catalogItem.titleHi,
      provider: item.catalogItem.provider,
      durationHours: item.catalogItem.durationHours,
      deliveryFormat: item.catalogItem.deliveryFormat,
      sequenceOrder: item.sequenceOrder,
      scheduledWeekStart: item.scheduledWeekStart,
      scheduledWeekEnd: item.scheduledWeekEnd,
      targetCompetency: item.targetCompetency,
      gapJustification: item.gapJustification,
      status: item.status,
      completedAt: item.completedAt ? item.completedAt.toISOString() : null,
    })),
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
      where: { isActive: true },
      include: {
        mappings: {
          include: { competency: { select: { code: true } } },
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
    titleEn: c.titleEn,
    durationHours: c.durationHours,
    difficultyLevel: c.difficultyLevel,
    prerequisiteCodes: toStringArray(c.prerequisiteCodes),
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
        reason: `Generated IDP (${proposal.items.length} items, ${proposal.totalPlannedHours}h / ${proposal.totalBudgetHours}h budget)`,
      },
    });

    return created;
  });

  return { planId: savedPlan.id, proposal };
}

/**
 * Closed-loop completion (TRAINER/ADMIN verification only — OFFICIAL learners cannot self-attest).
 * Marks course/IDP item COMPLETED and appends COURSE_COMPLETION evidence for every mapped
 * competency inside a single Prisma transaction.
 */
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

/**
 * Idempotent Sunbird/iGOT webhook processor.
 * Duplicate idempotencyKeys return immediately with { deduplicated: true }.
 */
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
