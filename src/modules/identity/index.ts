import type { UserRole } from "@prisma/client";
import { db } from "@/lib/db";
import { recordAuditEvent } from "@/lib/audit";
import { evaluateAccess, type AccessResource, type PermissionAction } from "@/lib/auth/rbac";
import { getCurrentSession } from "@/lib/auth/session";
import type { SessionUser } from "@/lib/auth/types";

export class AuthError extends Error {
  constructor(
    message: string,
    public readonly status: 401 | 403
  ) {
    super(message);
    this.name = "AuthError";
  }
}

export async function requireSession(): Promise<SessionUser> {
  const session = await getCurrentSession();
  if (!session) {
    throw new AuthError("Authentication required", 401);
  }
  return session;
}

export async function requirePermission(
  action: PermissionAction,
  resource?: AccessResource
): Promise<SessionUser> {
  const session = await requireSession();
  const decision = evaluateAccess(session, action, resource);
  if (!decision.allowed) {
    await recordAuditEvent({
      actorId: session.id,
      actorEmail: session.email,
      actorRole: session.role,
      action: "ACCESS_DENIED",
      entityType: "permission",
      entityId: action,
      divisionId: resource?.divisionId ?? session.divisionId,
      cadre: resource?.cadre ?? session.cadre,
      reason: decision.reason,
    });
    throw new AuthError(decision.reason, 403);
  }
  return session;
}

export async function listRecentAuditLogs(limit = 50) {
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

export async function updateUserRole(input: {
  actor: SessionUser;
  targetUserId: string;
  newRole: UserRole;
  reason: string;
}) {
  const target = await db.user.findUnique({ where: { id: input.targetUserId } });
  if (!target) {
    throw new Error("Target user not found");
  }

  const previousRole = target.role;
  const updated = await db.user.update({
    where: { id: target.id },
    data: { role: input.newRole },
    select: { id: true, email: true, role: true, divisionId: true, cadre: true },
  });

  await recordAuditEvent({
    actorId: input.actor.id,
    actorEmail: input.actor.email,
    actorRole: input.actor.role,
    action: "ROLE_CHANGED",
    entityType: "User",
    entityId: updated.id,
    divisionId: updated.divisionId,
    cadre: updated.cadre,
    reason: input.reason,
    metadata: { previousRole, newRole: input.newRole },
  });

  return updated;
}
