import { NextResponse } from "next/server";
import { recordAuditEvent } from "@/lib/audit";
import { destroySession, getCurrentSession } from "@/lib/auth/session";

export async function POST() {
  const session = await getCurrentSession();
  await destroySession();

  if (session) {
    await recordAuditEvent({
      actorId: session.id,
      actorEmail: session.email,
      actorRole: session.role,
      action: "AUTH_LOGOUT",
      entityType: "Session",
      divisionId: session.divisionId,
      cadre: session.cadre,
    });
  }

  return NextResponse.json({ ok: true });
}
