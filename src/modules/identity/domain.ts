export type UserRole = "OFFICIAL" | "TRAINER" | "ADMIN";

/**
 * Pure identity context passed as the first argument to every service method.
 * Zero framework or database imports.
 */
export interface ActorContext {
  id: string;
  email: string;
  role: UserRole;
  divisionId: string;
  divisionCode?: string;
  cadre: string;
}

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
    "analytics:learner",
  ],
  TRAINER: [
    "profile:read",
    "competency:read",
    "catalog:read",
    "assessment:take",
    "assessment:review",
    "material:ingest",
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

export function isNsstaTrainer(
  actor: Pick<ActorContext, "role" | "divisionCode">
): boolean {
  return actor.role === "TRAINER" && actor.divisionCode === "NSSTA";
}

export function evaluateAccess(
  actor: ActorContext,
  action: PermissionAction,
  resource?: AccessResource
): AccessDecision {
  const allowedActions = ROLE_PERMISSIONS[actor.role];
  if (!allowedActions.includes(action)) {
    return {
      allowed: false,
      reason: `Role ${actor.role} lacks permission ${action}`,
    };
  }

  if (actor.role === "ADMIN") {
    return { allowed: true, reason: "Authorized by ADMIN role" };
  }

  if (resource?.ownerId && resource.ownerId === actor.id) {
    return { allowed: true, reason: "Authorized as resource owner" };
  }

  if (isNsstaTrainer(actor)) {
    return {
      allowed: true,
      reason: "Authorized by NSSTA national faculty scope",
    };
  }

  if (resource?.divisionId && resource.divisionId !== actor.divisionId) {
    return {
      allowed: false,
      reason: `Cross-division access denied for ${actor.role}`,
    };
  }

  if (resource?.cadre && resource.cadre !== actor.cadre && actor.role === "OFFICIAL") {
    return {
      allowed: false,
      reason: "Cross-cadre access denied for OFFICIAL",
    };
  }

  return { allowed: true, reason: "Authorized by role and scope" };
}

export function hasRole(actor: Pick<ActorContext, "role">, roles: readonly UserRole[]): boolean {
  return roles.includes(actor.role);
}
