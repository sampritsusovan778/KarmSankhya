import { getCurrentSession } from "@/lib/auth/session";
import type { SessionUser } from "@/lib/auth/types";
import { AuthError } from "./service";

export {
  evaluateAccess,
  hasRole,
  isNsstaTrainer,
  type AccessDecision,
  type AccessResource,
  type ActorContext,
  type PermissionAction,
} from "./domain";
export {
  AuthError,
  assertPermission,
  getSystemHealthStatus,
  listRecentAuditLogs,
  updateUserRole,
} from "./service";

export async function requireSession(): Promise<SessionUser> {
  const session = await getCurrentSession();
  if (!session) {
    throw new AuthError("Authentication required", 401);
  }
  return session;
}
