import type { UserRole } from "@prisma/client";

export type AuthProviderKind = "local" | "oidc" | "saml";

export interface SessionUser {
  id: string;
  employeeCode: string;
  email: string;
  fullName: string;
  fullNameHi: string | null;
  designation: string;
  cadre: string;
  role: UserRole;
  divisionId: string;
  divisionCode: string;
  divisionNameEn: string;
  divisionNameHi: string;
  preferredLang: "en" | "hi";
  authProvider: string;
}

export interface AuthCredentials {
  email: string;
  password: string;
}

export interface AuthBoundary {
  readonly kind: AuthProviderKind;
  authenticate(credentials: AuthCredentials): Promise<SessionUser | null>;
}
