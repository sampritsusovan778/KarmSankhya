import type { AuditAction, Prisma, UserRole } from "@prisma/client";
import { db } from "@/lib/db";

export interface AuditEventInput {
  actorId?: string | null;
  actorEmail?: string | null;
  actorRole?: UserRole | null;
  action: AuditAction;
  entityType: string;
  entityId?: string | null;
  divisionId?: string | null;
  cadre?: string | null;
  reason?: string | null;
  metadata?: Prisma.InputJsonValue;
  ipAddress?: string | null;
}

/**
 * Append-only audit writer. Audit rows are immutable and must never be updated or deleted.
 */
export async function recordAuditEvent(input: AuditEventInput): Promise<void> {
  await db.auditLog.create({
    data: {
      actorId: input.actorId ?? null,
      actorEmail: input.actorEmail ?? null,
      actorRole: input.actorRole ?? null,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId ?? null,
      divisionId: input.divisionId ?? null,
      cadre: input.cadre ?? null,
      reason: input.reason ?? null,
      metadata: input.metadata,
      ipAddress: input.ipAddress ?? null,
    },
  });
}
