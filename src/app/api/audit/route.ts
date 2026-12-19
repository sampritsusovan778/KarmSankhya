import { NextResponse } from "next/server";
import { AuthError, listRecentAuditLogs, requirePermission } from "@/modules/identity";

export async function GET(request: Request) {
  try {
    await requirePermission("audit:read");
    const { searchParams } = new URL(request.url);
    const limitParam = Number(searchParams.get("limit") ?? "50");
    const events = await listRecentAuditLogs(Number.isFinite(limitParam) ? limitParam : 50);
    return NextResponse.json({ events });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("Audit route error:", error);
    return NextResponse.json({ error: "Failed to load audit events." }, { status: 500 });
  }
}
