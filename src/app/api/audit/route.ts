import { NextResponse } from "next/server";
import type { UserRole } from "@/modules/identity/domain";
import { buildCsvDocument } from "@/lib/csv";
import {
  AuthError,
  listRecentAuditLogs,
  requireSession,
} from "@/modules/identity";

export async function GET(request: Request) {
  try {
    const actor = await requireSession();
    const { searchParams } = new URL(request.url);
    const limitParam = Number(searchParams.get("limit") ?? "100");
    const roleRaw = searchParams.get("actorRole") ?? undefined;
    const actorRole: UserRole | undefined =
      roleRaw === "OFFICIAL" || roleRaw === "TRAINER" || roleRaw === "ADMIN"
        ? roleRaw
        : undefined;

    const events = await listRecentAuditLogs(actor, {
      action: searchParams.get("action") ?? undefined,
      actorRole,
      divisionId: searchParams.get("divisionId") ?? undefined,
      entityType: searchParams.get("entityType") ?? undefined,
      q: searchParams.get("q") ?? undefined,
      from: searchParams.get("from") ?? undefined,
      to: searchParams.get("to") ?? undefined,
      limit: Number.isFinite(limitParam) ? limitParam : 100,
    });

    if (searchParams.get("format") === "csv") {
      const csv = buildCsvDocument(
        [
          "Timestamp",
          "Action",
          "Actor Email",
          "Actor Role",
          "Entity Type",
          "Entity ID",
          "Division ID",
          "Cadre",
          "Reason",
          "Metadata",
        ],
        events.map((ev) => [
          ev.occurredAt.toISOString(),
          ev.action,
          ev.actorEmail,
          ev.actorRole,
          ev.entityType,
          ev.entityId,
          ev.divisionId,
          ev.cadre,
          ev.reason,
          ev.metadata ? JSON.stringify(ev.metadata) : "",
        ])
      );
      return new NextResponse(csv, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": 'attachment; filename="sankhyakarm-audit-trail.csv"',
        },
      });
    }

    return NextResponse.json({ events });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("Audit route error:", error);
    return NextResponse.json({ error: "Failed to load audit events." }, { status: 500 });
  }
}
