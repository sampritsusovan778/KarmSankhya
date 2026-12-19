import crypto from "crypto";
import { cookies } from "next/headers";
import { db } from "@/lib/db";
import type { SessionUser } from "./types";

export const SESSION_COOKIE_NAME = "sk_session";
const DEFAULT_MAX_AGE_SECONDS = 60 * 60 * 24 * 7; // 7 days

function getSessionMaxAge(): number {
  const parsed = Number(process.env.AUTH_SESSION_MAX_AGE_SECONDS);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : DEFAULT_MAX_AGE_SECONDS;
}

export function hashSessionToken(rawToken: string): string {
  const secret = process.env.AUTH_SECRET ?? "dev-fallback-secret-change-me";
  return crypto.createHmac("sha256", secret).update(rawToken).digest("hex");
}

export async function createSession(
  userId: string,
  meta?: { ipAddress?: string | null; userAgent?: string | null }
): Promise<{ token: string; expiresAt: Date }> {
  const rawToken = crypto.randomBytes(32).toString("base64url");
  const tokenHash = hashSessionToken(rawToken);
  const maxAge = getSessionMaxAge();
  const expiresAt = new Date(Date.now() + maxAge * 1000);

  await db.session.create({
    data: {
      tokenHash,
      userId,
      expiresAt,
      ipAddress: meta?.ipAddress ?? null,
      userAgent: meta?.userAgent ?? null,
    },
  });

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, rawToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
  });

  return { token: rawToken, expiresAt };
}

export async function getCurrentSession(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!rawToken) return null;

  const tokenHash = hashSessionToken(rawToken);
  const session = await db.session.findUnique({
    where: { tokenHash },
    include: {
      user: {
        include: {
          division: true,
        },
      },
    },
  });

  if (!session || session.expiresAt <= new Date() || !session.user.isActive) {
    return null;
  }

  const u = session.user;
  return {
    id: u.id,
    employeeCode: u.employeeCode,
    email: u.email,
    fullName: u.fullName,
    fullNameHi: u.fullNameHi,
    designation: u.designation,
    cadre: u.cadre,
    role: u.role,
    divisionId: u.divisionId,
    divisionCode: u.division.code,
    divisionNameEn: u.division.nameEn,
    divisionNameHi: u.division.nameHi,
    preferredLang: u.preferredLang === "hi" ? "hi" : "en",
    authProvider: u.authProvider,
  };
}

export async function destroySession(): Promise<void> {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (rawToken) {
    const tokenHash = hashSessionToken(rawToken);
    await db.session.deleteMany({ where: { tokenHash } });
  }
  cookieStore.delete(SESSION_COOKIE_NAME);
}
