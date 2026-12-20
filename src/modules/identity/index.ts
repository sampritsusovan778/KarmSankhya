import { getCurrentSession } from "@/lib/auth/session";
import type { SessionUser } from "@/lib/auth/types";
import { AuthError } from "./service";

export {
  ADMIN_ROLES,
  adminCreateUserSchema,
  adminUpdateUserSchema,
  evaluateAccess,
  hasRole,
  isNsstaTrainer,
  type AccessDecision,
  type AccessResource,
  type ActorContext,
  type AdminCreateUserInput,
  type AdminUpdateUserInput,
  type PermissionAction,
} from "./domain";
export {
  AuthError,
  assertPermission,
  createManagedUser,
  getSystemHealthStatus,
  listDivisionsForAdmin,
  listRecentAuditLogs,
  listUsersForAdmin,
  updateUserGovernance,
  updateUserRole,
  type AdminUserFilterOptions,
  type AuditLogFilterOptions,
} from "./service";

export async function requireSession(): Promise<SessionUser> {
  const session = await getCurrentSession();
  if (!session) {
    throw new AuthError("Authentication required", 401);
  }
  return session;
}
