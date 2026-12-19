import type { UserRole } from "@prisma/client";
import type { SessionUser } from "./types";

export interface AccessResource {
  ownerId?: string;
  divisionId?: string;
  cadre?: string;
}

export type PermissionAction =
  | "profile:read"
  | "profile:manage"
  | "competency:read"
  | "competency:manage"
  | "catalog:read"
  | "catalog:manage"
  | "assessment:take"
  | "assessment:review"
  | "material:ingest"
  | "copilot:ask"
  | "analytics:learner"
  | "analytics:trainer"
  | "analytics:admin"
  | "audit:read"
  | "users:manage";

const ROLE_PERMISSIONS: Record<UserRole, readonly PermissionAction[]> = {
  OFFICIAL: [
    "profile:read",
    "competency:read",
    "catalog:read",
    "assessment:take",
    "copilot:ask",
    "analytics:learner",
  ],
  TRAINER: [
    "profile:read",
    "competency:read",
    "catalog:read",
    "assessment:take",
    "assessment:review",
    "material:ingest",
    "copilot:ask",
    "analytics:learner",
    "analytics:trainer",
  ],
  ADMIN: [
    "profile:read",
    "profile:manage",
    "competency:read",
    "competency:manage",
    "catalog:read",
    "catalog:manage",
    "assessment:take",
    "assessment:review",
    "material:ingest",
    "copilot:ask",
    "analytics:learner",
    "analytics:trainer",
    "analytics:admin",
    "audit:read",
    "users:manage",
  ],
};

export interface AccessDecision {
  allowed: boolean;
  reason: string;
}

/**
 * Pure RBAC + ABAC (division/cadre/owner) policy check.
 */
export function evaluateAccess(
  user: Pick<SessionUser, "id" | "role" | "divisionId" | "cadre">,
  action: PermissionAction,
  resource?: AccessResource
): AccessDecision {
  const allowedActions = ROLE_PERMISSIONS[user.role];
  if (!allowedActions.includes(action)) {
    return {
      allowed: false,
      reason: `Role ${user.role} lacks permission ${action}`,
    };
  }

  // ADMIN has cross-division governance authority.
  if (user.role === "ADMIN") {
    return { allowed: true, reason: "Authorized by ADMIN role" };
  }

  // Self-access is always permitted when the role allows the action.
  if (resource?.ownerId && resource.ownerId === user.id) {
    return { allowed: true, reason: "Authorized as resource owner" };
  }

  // Division-scoped ABAC guard for non-admin users accessing divisional resources.
  if (resource?.divisionId && resource.divisionId !== user.divisionId) {
    // Trainers may review/ingest across NSSTA or their own division only.
    return {
      allowed: false,
      reason: `Cross-division access denied for ${user.role}`,
    };
  }

  // Cadre-scoped ABAC guard when a resource is explicitly restricted to a cadre.
  if (resource?.cadre && resource.cadre !== user.cadre && user.role === "OFFICIAL") {
    return {
      allowed: false,
      reason: `Cross-cadre access denied for OFFICIAL`,
    };
  }

  return { allowed: true, reason: "Authorized by role and scope" };
}

export function hasRole(user: Pick<SessionUser, "role">, roles: readonly UserRole[]): boolean {
  return roles.includes(user.role);
}
