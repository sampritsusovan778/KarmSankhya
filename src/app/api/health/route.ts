import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export async function GET() {
  try {
    const vectorRows = await db.$queryRaw<Array<{ extname: string }>>`
      SELECT extname FROM pg_extension WHERE extname = 'vector'
    `;
    const [divisions, users] = await Promise.all([
      db.division.count(),
      db.user.count(),
    ]);

    return NextResponse.json({
      status: "ok",
      pgvectorEnabled: vectorRows.length > 0,
      divisions,
      users,
      authProvider: process.env.AUTH_PROVIDER ?? "local",
      llmProvider: process.env.LLM_PROVIDER ?? "mock",
    });
  } catch (error) {
    console.error("Health check failed:", error);
    return NextResponse.json({ status: "error" }, { status: 503 });
  }
}
