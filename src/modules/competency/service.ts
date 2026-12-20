import bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import {
  AuthError,
  assertPermission,
  isNsstaTrainer,
  type ActorContext,
} from "@/modules/identity";
import {
  SOURCE_BASE_CONFIDENCE,
  SOURCE_WEIGHTS,
  computeEffectiveCompetency,
  computeExpiryDate,
  parseAndValidateHrmsCsv,
  validateHrmsJsonRecords,
  type BenchmarkKind,
  type CompetencyDomain,
  type EffectiveCompetencyResult,
  type EvidenceSource,
  type ParsedImportRowResult,
} from "./domain";

export interface CompetencyMatrixRow {
  competencyId: string;
  code: string;
  domain: CompetencyDomain;
  nameEn: string;
  nameHi: string;
  descriptionEn: string;
  descriptionHi: string;
  validityMonths: number;
  rubrics: {
    l1: string;
    l2: string;
    l3: string;
    l4: string;
    l5: string;
  };
  targetLevel: number | null;
  effective: EffectiveCompetencyResult;
  recentEvidence: Array<{
    id: string;
    source: EvidenceSource;
    level: number;
    weight: number;
    confidence: number;
    notes: string | null;
    observedAt: string;
    expiresAt: string | null;
    verifiedByEmail: string | null;
  }>;
  lectures: Array<{
    id: string;
    titleEn: string;
    titleHi: string;
    youtubeVideoId: string | null;
    resourceUrl: string | null;
    durationHours: number;
  }>;
  studyMaterialCount: number;
}

export async function listCompetencyOntology(
  actor: ActorContext,
  domain?: CompetencyDomain
) {
  await assertPermission(actor, "competency:read", { ownerId: actor.id });

  return db.competency.findMany({
    where: {
      isActive: true,
      ...(domain ? { domain } : {}),
    },
    orderBy: [{ domain: "asc" }, { code: "asc" }],
  });
}

export async function getUserCompetencyMatrix(
  actor: ActorContext,
  targetUserId?: string
): Promise<{
  subject: {
    id: string;
    employeeCode: string;
    fullName: string;
    designation: string;
    cadre: string;
    divisionCode: string;
    divisionNameEn: string;
  };
  rows: CompetencyMatrixRow[];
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

  const [competencies, benchmarks, evidence, catalogMappings, approvedMaterials] =
    await Promise.all([
      db.competency.findMany({
        where: { isActive: true },
        orderBy: [{ domain: "asc" }, { code: "asc" }],
      }),
      db.roleBenchmark.findMany({
        where: {
          designation: subject.designation,
          cadre: subject.cadre,
          kind: "CURRENT_ROLE",
          OR: [{ divisionCode: null }, { divisionCode: subject.division.code }],
        },
      }),
      db.competencyEvidence.findMany({
        where: { userId: subject.id },
        orderBy: { observedAt: "desc" },
        include: {
          verifiedBy: { select: { email: true } },
        },
      }),
      db.catalogCompetencyMap.findMany({
        where: {
          catalogItem: {
            isActive: true,
            OR: [
              { resourceType: { in: ["LECTURE_VIDEO", "STUDY_MATERIAL"] } },
              { source: "YOUTUBE_LECTURE" },
            ],
          },
        },
        include: {
          catalogItem: {
            select: {
              id: true,
              titleEn: true,
              titleHi: true,
              source: true,
              resourceType: true,
              youtubeVideoId: true,
              resourceUrl: true,
              durationHours: true,
            },
          },
        },
      }),
      db.trainingMaterial.groupBy({
        by: ["competencyId"],
        where: { status: "APPROVED" },
        _count: { id: true },
      }),
    ]);

  const lecturesByComp = new Map<
    string,
    Array<{
      id: string;
      titleEn: string;
      titleHi: string;
      youtubeVideoId: string | null;
      resourceUrl: string | null;
      durationHours: number;
    }>
  >();
  const studyCountByComp = new Map<string, number>();

  for (const row of approvedMaterials) {
    studyCountByComp.set(row.competencyId, row._count.id);
  }

  for (const mapRow of catalogMappings) {
    const item = mapRow.catalogItem;
    if (item.resourceType === "LECTURE_VIDEO" || item.source === "YOUTUBE_LECTURE") {
      const list = lecturesByComp.get(mapRow.competencyId) ?? [];
      list.push({
        id: item.id,
        titleEn: item.titleEn,
        titleHi: item.titleHi,
        youtubeVideoId: item.youtubeVideoId,
        resourceUrl: item.resourceUrl,
        durationHours: item.durationHours,
      });
      lecturesByComp.set(mapRow.competencyId, list);
    } else if (item.resourceType === "STUDY_MATERIAL") {
      studyCountByComp.set(
        mapRow.competencyId,
        (studyCountByComp.get(mapRow.competencyId) ?? 0) + 1
      );
    }
  }

  const targetByComp = new Map<string, number>();
  for (const bm of benchmarks) {
    const existing = targetByComp.get(bm.competencyId);
    if (existing === undefined || bm.targetLevel > existing) {
      targetByComp.set(bm.competencyId, bm.targetLevel);
    }
  }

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
  const rows: CompetencyMatrixRow[] = competencies.map((comp) => {
    const compEvidence = evidenceByComp.get(comp.id) ?? [];
    const effective = computeEffectiveCompetency(
      compEvidence.map((e) => ({
        source: e.source,
        level: e.level,
        weight: e.weight,
        confidence: e.confidence,
        observedAt: e.observedAt,
        expiresAt: e.expiresAt,
      })),
      now
    );

    return {
      competencyId: comp.id,
      code: comp.code,
      domain: comp.domain,
      nameEn: comp.nameEn,
      nameHi: comp.nameHi,
      descriptionEn: comp.descriptionEn,
      descriptionHi: comp.descriptionHi,
      validityMonths: comp.validityMonths,
      rubrics: {
        l1: comp.rubricL1,
        l2: comp.rubricL2,
        l3: comp.rubricL3,
        l4: comp.rubricL4,
        l5: comp.rubricL5,
      },
      targetLevel: targetByComp.get(comp.id) ?? null,
      effective,
      recentEvidence: compEvidence.slice(0, 5).map((e) => ({
        id: e.id,
        source: e.source,
        level: e.level,
        weight: e.weight,
        confidence: e.confidence,
        notes: e.notes,
        observedAt: e.observedAt.toISOString(),
        expiresAt: e.expiresAt ? e.expiresAt.toISOString() : null,
        verifiedByEmail: e.verifiedBy?.email ?? null,
      })),
      lectures: lecturesByComp.get(comp.id) ?? [],
      studyMaterialCount: studyCountByComp.get(comp.id) ?? 0,
    };
  });

  return {
    subject: {
      id: subject.id,
      employeeCode: subject.employeeCode,
      fullName: subject.fullName,
      designation: subject.designation,
      cadre: subject.cadre,
      divisionCode: subject.division.code,
      divisionNameEn: subject.division.nameEn,
    },
    rows,
  };
}

export async function listRoleBenchmarks(actor: ActorContext) {
  await assertPermission(actor, "competency:read", { ownerId: actor.id });

  return db.roleBenchmark.findMany({
    include: {
      competency: {
        select: { code: true, nameEn: true, domain: true },
      },
    },
    orderBy: [{ designation: "asc" }, { cadre: "asc" }, { kind: "asc" }],
  });
}

export async function upsertRoleBenchmark(
  actor: ActorContext,
  input: {
    designation: string;
    cadre: string;
    divisionCode?: string | null;
    kind: BenchmarkKind;
    competencyId: string;
    targetLevel: number;
    isMandatory: boolean;
  }
) {
  await assertPermission(actor, "competency:manage");

  return db.$transaction(async (tx) => {
    const existing = await tx.roleBenchmark.findFirst({
      where: {
        designation: input.designation,
        cadre: input.cadre,
        divisionCode: input.divisionCode ?? null,
        kind: input.kind,
        competencyId: input.competencyId,
      },
    });

    const record = existing
      ? await tx.roleBenchmark.update({
          where: { id: existing.id },
          data: {
            targetLevel: input.targetLevel,
            isMandatory: input.isMandatory,
          },
        })
      : await tx.roleBenchmark.create({
          data: {
            designation: input.designation,
            cadre: input.cadre,
            divisionCode: input.divisionCode ?? null,
            kind: input.kind,
            competencyId: input.competencyId,
            targetLevel: input.targetLevel,
            isMandatory: input.isMandatory,
          },
        });

    await tx.auditLog.create({
      data: {
        actorId: actor.id,
        actorEmail: actor.email,
        actorRole: actor.role,
        action: "GOVERNANCE_TRANSITION",
        entityType: "RoleBenchmark",
        entityId: record.id,
        cadre: input.cadre,
        reason: existing ? "Updated role benchmark target" : "Created role benchmark target",
        metadata: {
          designation: input.designation,
          kind: input.kind,
          targetLevel: input.targetLevel,
        },
      },
    });

    return record;
  });
}

export async function deleteRoleBenchmark(actor: ActorContext, benchmarkId: string) {
  await assertPermission(actor, "competency:manage");

  return db.$transaction(async (tx) => {
    const existing = await tx.roleBenchmark.findUnique({
      where: { id: benchmarkId },
      include: { competency: { select: { code: true } } },
    });
    if (!existing) {
      throw new Error("Role benchmark not found.");
    }

    await tx.roleBenchmark.delete({ where: { id: existing.id } });

    await tx.auditLog.create({
      data: {
        actorId: actor.id,
        actorEmail: actor.email,
        actorRole: actor.role,
        action: "GOVERNANCE_TRANSITION",
        entityType: "RoleBenchmark",
        entityId: existing.id,
        divisionId: actor.divisionId,
        cadre: existing.cadre,
        reason: `Deleted role benchmark ${existing.designation} (${existing.cadre}) -> ${existing.competency.code}`,
        metadata: {
          designation: existing.designation,
          cadre: existing.cadre,
          divisionCode: existing.divisionCode,
          kind: existing.kind,
          competencyCode: existing.competency.code,
          targetLevel: existing.targetLevel,
        },
      },
    });

    return { deletedId: existing.id };
  });
}

/**
 * Appends an immutable evidence entry to the Competency Evidence Ledger via API.
 * Strictly blocks direct API writes for DIAGNOSTIC, COURSE_COMPLETION, and HRMS_BASELINE
 * (those sources may only be written internally by their own domain services/webhooks).
 * MANUAL_OVERRIDE requires ADMIN; SUPERVISOR_ENDORSEMENT requires TRAINER or ADMIN.
 */
export async function appendCompetencyEvidence(
  actor: ActorContext,
  input: {
    userId: string;
    competencyId: string;
    source: EvidenceSource;
    level: number;
    notes?: string;
    referenceId?: string;
  }
) {
  if (input.source !== "MANUAL_OVERRIDE" && input.source !== "SUPERVISOR_ENDORSEMENT") {
    throw new AuthError(
      `Source "${input.source}" cannot be appended directly. Only MANUAL_OVERRIDE and SUPERVISOR_ENDORSEMENT are allowed via this endpoint.`,
      403
    );
  }

  const subject = await db.user.findUnique({
    where: { id: input.userId },
    select: { id: true, divisionId: true, cadre: true },
  });
  if (!subject) {
    throw new Error("Target official not found.");
  }

  if (input.source === "MANUAL_OVERRIDE") {
    await assertPermission(actor, "competency:manage", {
      divisionId: subject.divisionId,
      cadre: subject.cadre,
    });
  } else {
    await assertPermission(actor, "assessment:review", {
      divisionId: subject.divisionId,
      cadre: subject.cadre,
    });
  }

  return db.$transaction(async (tx) => {
    const competency = await tx.competency.findUnique({
      where: { id: input.competencyId },
      select: { id: true, code: true, validityMonths: true },
    });
    if (!competency) {
      throw new Error("Competency not found.");
    }

    const observedAt = new Date();
    const expiresAt = computeExpiryDate(observedAt, competency.validityMonths);

    const entry = await tx.competencyEvidence.create({
      data: {
        userId: subject.id,
        competencyId: competency.id,
        source: input.source,
        level: input.level,
        weight: SOURCE_WEIGHTS[input.source],
        confidence: SOURCE_BASE_CONFIDENCE[input.source],
        verifiedById:
          input.source === "MANUAL_OVERRIDE" || input.source === "SUPERVISOR_ENDORSEMENT"
            ? actor.id
            : null,
        referenceId: input.referenceId ?? null,
        notes: input.notes ?? null,
        observedAt,
        expiresAt,
      },
    });

    if (input.source === "MANUAL_OVERRIDE" || input.source === "SUPERVISOR_ENDORSEMENT") {
      await tx.auditLog.create({
        data: {
          actorId: actor.id,
          actorEmail: actor.email,
          actorRole: actor.role,
          action: "MANUAL_OVERRIDE",
          entityType: "CompetencyEvidence",
          entityId: entry.id,
          divisionId: subject.divisionId,
          cadre: subject.cadre,
          reason: input.notes ?? `${input.source} recorded for ${competency.code}`,
          metadata: {
            source: input.source,
            level: input.level,
            competencyCode: competency.code,
          },
        },
      });
    }

    return entry;
  });
}

export interface ImportPreviewResponse {
  totalRows: number;
  validCount: number;
  errorCount: number;
  rows: ParsedImportRowResult[];
}

export async function previewHrmsImport(
  actor: ActorContext,
  input: { format: "csv"; content: string } | { format: "json"; records: unknown[] }
): Promise<ImportPreviewResponse> {
  await assertPermission(actor, "users:manage");

  const parsed =
    input.format === "csv"
      ? parseAndValidateHrmsCsv(input.content)
      : validateHrmsJsonRecords(input.records);

  const validDivisions = new Set(
    (await db.division.findMany({ select: { code: true } })).map((d) => d.code)
  );
  const validCompetencies = new Set(
    (await db.competency.findMany({ select: { code: true } })).map((c) => c.code)
  );

  const enriched = parsed.map((row) => {
    if (!row.data) return row;
    const refErrors: string[] = [];
    if (!validDivisions.has(row.data.divisionCode)) {
      refErrors.push(`divisionCode: Unknown division "${row.data.divisionCode}"`);
    }
    if (row.data.competencyCode && !validCompetencies.has(row.data.competencyCode)) {
      refErrors.push(`competencyCode: Unknown competency "${row.data.competencyCode}"`);
    }
    if (refErrors.length > 0) {
      return { ...row, data: undefined, errors: refErrors };
    }
    return row;
  });

  const validCount = enriched.filter((r) => r.errors.length === 0 && r.data).length;
  return {
    totalRows: enriched.length,
    validCount,
    errorCount: enriched.length - validCount,
    rows: enriched,
  };
}

export async function commitHrmsImport(
  actor: ActorContext,
  input: { format: "csv"; content: string } | { format: "json"; records: unknown[] }
) {
  await assertPermission(actor, "users:manage");

  const preview = await previewHrmsImport(actor, input);
  const validRows = preview.rows
    .map((r) => r.data)
    .filter((d): d is NonNullable<typeof d> => d !== undefined);

  if (validRows.length === 0) {
    throw new Error("No valid HRMS rows found to commit.");
  }

  const defaultPasswordHash = await bcrypt.hash("ChangeMe@2026", 10);

  return db.$transaction(async (tx) => {
    const divisions = await tx.division.findMany();
    const divByCode = new Map(divisions.map((d) => [d.code, d.id]));
    const competencies = await tx.competency.findMany();
    const compByCode = new Map(competencies.map((c) => [c.code, c]));

    let usersUpserted = 0;
    let evidenceAppended = 0;

    for (const row of validRows) {
      const divisionId = divByCode.get(row.divisionCode);
      if (!divisionId) continue;

      const user = await tx.user.upsert({
        where: { employeeCode: row.employeeCode },
        update: {
          email: row.email,
          fullName: row.fullName,
          fullNameHi: row.fullNameHi ?? null,
          designation: row.designation,
          cadre: row.cadre,
          divisionId,
        },
        create: {
          employeeCode: row.employeeCode,
          email: row.email,
          passwordHash: defaultPasswordHash,
          fullName: row.fullName,
          fullNameHi: row.fullNameHi ?? null,
          designation: row.designation,
          cadre: row.cadre,
          role: "OFFICIAL",
          divisionId,
        },
      });
      usersUpserted += 1;

      if (row.competencyCode && row.baselineLevel !== undefined) {
        const comp = compByCode.get(row.competencyCode);
        if (comp) {
          const observedAt = new Date();
          await tx.competencyEvidence.create({
            data: {
              userId: user.id,
              competencyId: comp.id,
              source: "HRMS_BASELINE",
              level: row.baselineLevel,
              weight: SOURCE_WEIGHTS.HRMS_BASELINE,
              confidence: SOURCE_BASE_CONFIDENCE.HRMS_BASELINE,
              notes: `HRMS ${input.format.toUpperCase()} baseline import`,
              observedAt,
              expiresAt: computeExpiryDate(observedAt, comp.validityMonths),
            },
          });
          evidenceAppended += 1;
        }
      }
    }

    await tx.auditLog.create({
      data: {
        actorId: actor.id,
        actorEmail: actor.email,
        actorRole: actor.role,
        action: "IMPORT_COMMITTED",
        entityType: "HRMSImport",
        divisionId: actor.divisionId,
        cadre: actor.cadre,
        reason: `Committed ${usersUpserted} profiles and ${evidenceAppended} baseline evidence rows`,
        metadata: {
          format: input.format,
          totalRows: preview.totalRows,
          usersUpserted,
          evidenceAppended,
          skippedErrors: preview.errorCount,
        },
      },
    });

    return {
      totalRows: preview.totalRows,
      usersUpserted,
      evidenceAppended,
      skippedErrors: preview.errorCount,
    };
  });
}

export async function listOfficialsForSelect(actor: ActorContext) {
  await assertPermission(actor, "competency:read", { ownerId: actor.id });

  const where =
    actor.role === "ADMIN"
      ? { isActive: true }
      : isNsstaTrainer(actor)
        ? { isActive: true, role: "OFFICIAL" as const, id: { not: actor.id } }
        : actor.role === "TRAINER"
          ? { isActive: true, divisionId: actor.divisionId }
          : { id: actor.id };

  return db.user.findMany({
    where,
    select: {
      id: true,
      fullName: true,
      employeeCode: true,
      designation: true,
      cadre: true,
      role: true,
      division: { select: { code: true } },
    },
    orderBy: { fullName: "asc" },
  });
}
