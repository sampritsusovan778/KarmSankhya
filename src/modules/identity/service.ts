import type { UserRole } from "@prisma/client";
import { db } from "@/lib/db";
import { recordAuditEvent } from "@/lib/audit";
import {
  evaluateAccess,
  type AccessResource,
  type ActorContext,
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

export async function listRecentAuditLogs(actor: ActorContext, limit = 50) {
  await assertPermission(actor, "audit:read");

  return db.auditLog.findMany({
    take: Math.min(Math.max(limit, 1), 200),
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
      occurredAt: true,
    },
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
  await assertPermission(actor, "users:manage");

  return db.$transaction(async (tx) => {
    const target = await tx.user.findUnique({ where: { id: input.targetUserId } });
    if (!target) {
      throw new Error("Target user not found");
    }

    const previousRole = target.role;
    const updated = await tx.user.update({
      where: { id: target.id },
      data: { role: input.newRole },
      select: { id: true, email: true, role: true, divisionId: true, cadre: true },
    });

    await tx.auditLog.create({
      data: {
        actorId: actor.id,
        actorEmail: actor.email,
        actorRole: actor.role,
        action: "ROLE_CHANGED",
        entityType: "User",
        entityId: updated.id,
        divisionId: updated.divisionId,
        cadre: updated.cadre,
        reason: input.reason,
        metadata: { previousRole, newRole: input.newRole },
      },
    });

    return updated;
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
    llmProvider: process.env.LLM_PROVIDER ?? "mock",
  };
}
