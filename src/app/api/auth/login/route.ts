import { NextResponse } from "next/server";
import { z } from "zod";
import { recordAuditEvent } from "@/lib/audit";
import { resolveAuthProvider } from "@/lib/auth/provider";
import { createSession } from "@/lib/auth/session";

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
    }

    const ipAddress = request.headers.get("x-forwarded-for") ?? "local";
    const userAgent = request.headers.get("user-agent") ?? null;
    const provider = resolveAuthProvider();
    const user = await provider.authenticate(parsed.data);

    if (!user) {
      await recordAuditEvent({
        actorEmail: parsed.data.email.toLowerCase(),
        action: "AUTH_LOGIN_FAILED",
        entityType: "Session",
        reason: "Invalid credentials",
        ipAddress,
      });
      return NextResponse.json({ error: "Invalid email or password." }, { status: 401 });
    }

    await createSession(user.id, { ipAddress, userAgent });
    await recordAuditEvent({
      actorId: user.id,
      actorEmail: user.email,
      actorRole: user.role,
      action: "AUTH_LOGIN",
      entityType: "Session",
      divisionId: user.divisionId,
      cadre: user.cadre,
      ipAddress,
    });

    return NextResponse.json({ user });
  } catch (error) {
    console.error("Login error:", error);
    return NextResponse.json({ error: "Authentication service error." }, { status: 500 });
  }
}
