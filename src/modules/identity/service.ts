import crypto from "crypto";
import bcrypt from "bcryptjs";
import type { Prisma, UserRole } from "@prisma/client";
import { db } from "@/lib/db";
import { recordAuditEvent } from "@/lib/audit";
import {
  evaluateAccess,
  type AccessResource,
  type ActorContext,
  type AdminCreateUserInput,
  type AdminUpdateUserInput,
  type PermissionAction,
} from "./domain";

export class AuthError extends Error {
  constructor(
    message: string,
    public readonly status: 401 | 403
  ) {
    super(message);
    this.name = "AuthError";
  }
}

export async function assertPermission(
  actor: ActorContext,
  action: PermissionAction,
  resource?: AccessResource
): Promise<void> {
  const decision = evaluateAccess(actor, action, resource);
  if (!decision.allowed) {
    await recordAuditEvent({
      actorId: actor.id,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: "ACCESS_DENIED",
      entityType: "permission",
      entityId: action,
      divisionId: resource?.divisionId ?? actor.divisionId,
      cadre: resource?.cadre ?? actor.cadre,
      reason: decision.reason,
    });
    throw new AuthError(decision.reason, 403);
  }
}

export interface AuditLogFilterOptions {
  action?: string;
  actorRole?: UserRole;
  divisionId?: string;
  entityType?: string;
  q?: string;
  from?: string;
  to?: string;
  limit?: number;
}

export async function listRecentAuditLogs(
  actor: ActorContext,
  limitOrFilters: number | AuditLogFilterOptions = 50
) {
  await assertPermission(actor, "audit:read");

  const opts: AuditLogFilterOptions =
    typeof limitOrFilters === "number" ? { limit: limitOrFilters } : limitOrFilters;

  const limit = Math.min(Math.max(opts.limit ?? 100, 1), 500);
  const where: Prisma.AuditLogWhereInput = {};

  if (opts.action) where.action = opts.action as Prisma.AuditLogWhereInput["action"];
  if (opts.actorRole) where.actorRole = opts.actorRole;
  if (opts.divisionId) where.divisionId = opts.divisionId;
  if (opts.entityType) where.entityType = opts.entityType;

  if (opts.from || opts.to) {
    where.occurredAt = {
      ...(opts.from ? { gte: new Date(opts.from) } : {}),
      ...(opts.to ? { lte: new Date(opts.to) } : {}),
    };
  }

  if (opts.q && opts.q.trim().length > 0) {
    const query = opts.q.trim();
    where.OR = [
      { actorEmail: { contains: query, mode: "insensitive" } },
      { entityType: { contains: query, mode: "insensitive" } },
      { entityId: { contains: query, mode: "insensitive" } },
      { reason: { contains: query, mode: "insensitive" } },
    ];
  }

  return db.auditLog.findMany({
    where,
    take: limit,
    orderBy: { occurredAt: "desc" },
    select: {
      id: true,
      actorEmail: true,
      actorRole: true,
      action: true,
      entityType: true,
      entityId: true,
      divisionId: true,
      cadre: true,
      reason: true,
      metadata: true,
      occurredAt: true,
    },
  });
}

export interface AdminUserFilterOptions {
  role?: UserRole;
  divisionId?: string;
  cadre?: string;
  isActive?: boolean;
  q?: string;
}

export async function listDivisionsForAdmin(actor: ActorContext) {
  await assertPermission(actor, "users:manage");

  return db.division.findMany({
    orderBy: { code: "asc" },
    select: { id: true, code: true, nameEn: true, nameHi: true },
  });
}

export async function listUsersForAdmin(
  actor: ActorContext,
  filters: AdminUserFilterOptions = {}
) {
  await assertPermission(actor, "users:manage");

  const where: Prisma.UserWhereInput = {};
  if (filters.role) where.role = filters.role;
  if (filters.divisionId) where.divisionId = filters.divisionId;
  if (filters.cadre) where.cadre = filters.cadre;
  if (filters.isActive !== undefined) where.isActive = filters.isActive;
  if (filters.q && filters.q.trim().length > 0) {
    const q = filters.q.trim();
    where.OR = [
      { fullName: { contains: q, mode: "insensitive" } },
      { email: { contains: q, mode: "insensitive" } },
      { employeeCode: { contains: q, mode: "insensitive" } },
      { designation: { contains: q, mode: "insensitive" } },
    ];
  }

  const users = await db.user.findMany({
    where,
    include: {
      division: { select: { id: true, code: true, nameEn: true } },
      _count: { select: { evidence: true } },
    },
    orderBy: [{ isActive: "desc" }, { fullName: "asc" }],
  });

  return users.map((u) => ({
    id: u.id,
    employeeCode: u.employeeCode,
    email: u.email,
    fullName: u.fullName,
    fullNameHi: u.fullNameHi,
    designation: u.designation,
    cadre: u.cadre,
    role: u.role,
    isActive: u.isActive,
    divisionId: u.divisionId,
    divisionCode: u.division.code,
    divisionNameEn: u.division.nameEn,
    evidenceCount: u._count.evidence,
    createdAt: u.createdAt.toISOString(),
  }));
}

export async function createManagedUser(
  actor: ActorContext,
  input: AdminCreateUserInput
) {
  await assertPermission(actor, "users:manage");

  const division = await db.division.findUnique({ where: { id: input.divisionId } });
  if (!division) {
    throw new Error("Selected division not found.");
  }

  const generatedInitialPassword =
    input.password ?? crypto.randomBytes(18).toString("base64url");
  const passwordHash = await bcrypt.hash(generatedInitialPassword, 12);

  return db.$transaction(async (tx) => {
    const created = await tx.user.create({
      data: {
        employeeCode: input.employeeCode,
        email: input.email.toLowerCase(),
        passwordHash,
        fullName: input.fullName,
        fullNameHi: input.fullNameHi ?? null,
        designation: input.designation,
        cadre: input.cadre,
        divisionId: input.divisionId,
        role: input.role,
        isActive: true,
      },
      include: { division: { select: { code: true, nameEn: true } } },
    });

    await tx.auditLog.create({
      data: {
        actorId: actor.id,
        actorEmail: actor.email,
        actorRole: actor.role,
        action: "USER_CREATED",
        entityType: "User",
        entityId: created.id,
        divisionId: created.divisionId,
        cadre: created.cadre,
        reason: input.reason,
        metadata: {
          employeeCode: created.employeeCode,
          email: created.email,
          role: created.role,
          divisionCode: created.division.code,
          autoGeneratedPassword: !input.password,
        },
      },
    });

    return {
      user: {
        id: created.id,
        employeeCode: created.employeeCode,
        email: created.email,
        fullName: created.fullName,
        fullNameHi: created.fullNameHi,
        designation: created.designation,
        cadre: created.cadre,
        role: created.role,
        isActive: created.isActive,
        divisionId: created.divisionId,
        divisionCode: created.division.code,
        divisionNameEn: created.division.nameEn,
      },
      // Returned once at creation only if generated automatically so Admin can hand off securely.
      temporaryPassword: input.password ? null : generatedInitialPassword,
    };
  });
}

export async function updateUserGovernance(
  actor: ActorContext,
  targetUserId: string,
  input: AdminUpdateUserInput
) {
  await assertPermission(actor, "users:manage");

  return db.$transaction(async (tx) => {
    const target = await tx.user.findUnique({ where: { id: targetUserId } });
    if (!target) {
      throw new Error("Target user not found.");
    }

    if (target.id === actor.id) {
      if (input.role !== undefined && input.role !== "ADMIN") {
        throw new Error("You cannot demote your own ADMIN account.");
      }
      if (input.isActive === false) {
        throw new Error("You cannot deactivate your own account.");
      }
    }

    if (input.divisionId && input.divisionId !== target.divisionId) {
      const divExists = await tx.division.findUnique({ where: { id: input.divisionId } });
      if (!divExists) throw new Error("Selected division not found.");
    }

    const updated = await tx.user.update({
      where: { id: target.id },
      data: {
        ...(input.fullName !== undefined ? { fullName: input.fullName } : {}),
        ...(input.fullNameHi !== undefined ? { fullNameHi: input.fullNameHi } : {}),
        ...(input.designation !== undefined ? { designation: input.designation } : {}),
        ...(input.cadre !== undefined ? { cadre: input.cadre } : {}),
        ...(input.divisionId !== undefined ? { divisionId: input.divisionId } : {}),
        ...(input.role !== undefined ? { role: input.role } : {}),
        ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
      },
      include: { division: { select: { code: true, nameEn: true } } },
    });

    const roleChanged = input.role !== undefined && input.role !== target.role;
    const scopeChanged =
      (input.divisionId !== undefined && input.divisionId !== target.divisionId) ||
      (input.cadre !== undefined && input.cadre !== target.cadre);
    const deactivated = input.isActive === false && target.isActive;

    // Revoke active sessions whenever security boundary changes.
    if (deactivated || roleChanged || (input.divisionId !== undefined && input.divisionId !== target.divisionId)) {
      await tx.session.deleteMany({ where: { userId: target.id } });
    }

    const auditAction = roleChanged
      ? "ROLE_CHANGED"
      : scopeChanged
        ? "SCOPE_CHANGED"
        : "USER_UPDATED";

    await tx.auditLog.create({
      data: {
        actorId: actor.id,
        actorEmail: actor.email,
        actorRole: actor.role,
        action: auditAction,
        entityType: "User",
        entityId: updated.id,
        divisionId: updated.divisionId,
        cadre: updated.cadre,
        reason: input.reason,
        metadata: {
          before: {
            role: target.role,
            divisionId: target.divisionId,
            cadre: target.cadre,
            designation: target.designation,
            isActive: target.isActive,
          },
          after: {
            role: updated.role,
            divisionId: updated.divisionId,
            cadre: updated.cadre,
            designation: updated.designation,
            isActive: updated.isActive,
          },
          sessionsRevoked: deactivated || roleChanged || input.divisionId !== target.divisionId,
        },
      },
    });

    return {
      id: updated.id,
      employeeCode: updated.employeeCode,
      email: updated.email,
      fullName: updated.fullName,
      fullNameHi: updated.fullNameHi,
      designation: updated.designation,
      cadre: updated.cadre,
      role: updated.role,
      isActive: updated.isActive,
      divisionId: updated.divisionId,
      divisionCode: updated.division.code,
      divisionNameEn: updated.division.nameEn,
    };
  });
}

export async function updateUserRole(
  actor: ActorContext,
  input: {
    targetUserId: string;
    newRole: UserRole;
    reason: string;
  }
) {
  return updateUserGovernance(actor, input.targetUserId, {
    role: input.newRole,
    reason: input.reason,
  });
}

export async function getSystemHealthStatus() {
  const vectorRows = await db.$queryRaw<Array<{ extname: string }>>`
    SELECT extname FROM pg_extension WHERE extname = 'vector'
  `;
  const [divisions, users] = await Promise.all([
    db.division.count(),
    db.user.count(),
  ]);

  return {
    status: "ok" as const,
    pgvectorEnabled: vectorRows.length > 0,
    divisions,
    users,
    authProvider: process.env.AUTH_PROVIDER ?? "local",
    llmProvider: process.env.LLM_PROVIDER ?? "ollama",
  };
}
