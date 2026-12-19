import bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import type { AuthBoundary, AuthCredentials, AuthProviderKind, SessionUser } from "./types";

class LocalCredentialAuthProvider implements AuthBoundary {
  readonly kind: AuthProviderKind = "local";

  async authenticate(credentials: AuthCredentials): Promise<SessionUser | null> {
    const email = credentials.email.trim().toLowerCase();
    const user = await db.user.findUnique({
      where: { email },
      include: { division: true },
    });

    if (!user || !user.isActive) return null;

    const valid = await bcrypt.compare(credentials.password, user.passwordHash);
    if (!valid) return null;

    await db.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    return {
      id: user.id,
      employeeCode: user.employeeCode,
      email: user.email,
      fullName: user.fullName,
      fullNameHi: user.fullNameHi,
      designation: user.designation,
      cadre: user.cadre,
      role: user.role,
      divisionId: user.divisionId,
      divisionCode: user.division.code,
      divisionNameEn: user.division.nameEn,
      divisionNameHi: user.division.nameHi,
      preferredLang: user.preferredLang === "hi" ? "hi" : "en",
      authProvider: user.authProvider,
    };
  }
}

/**
 * Factory returning the active auth provider behind the OIDC/SAML-ready boundary.
 * Live Jan Parichay OIDC/SAML adapters plug in here in a post-v1 release.
 */
export function resolveAuthProvider(): AuthBoundary {
  const configured = (process.env.AUTH_PROVIDER ?? "local").toLowerCase();
  if (configured === "oidc" || configured === "saml") {
    throw new Error(
      `Auth provider "${configured}" is reserved for post-v1 Jan Parichay SSO integration. Use AUTH_PROVIDER=local for v1.`
    );
  }
  return new LocalCredentialAuthProvider();
}
