import crypto from "crypto";
import { NextResponse } from "next/server";
import { processPendingJobs } from "@/lib/jobs/worker";
import { AuthError, assertPermission, requireSession } from "@/modules/identity";

function hasValidCronBearer(authHeader: string | null): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret || !authHeader || !authHeader.startsWith("Bearer ")) return false;
  const provided = authHeader.slice("Bearer ".length);
  const a = Buffer.from(provided);
  const b = Buffer.from(secret);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export async function POST(request: Request) {
  try {
    const cronAuthorized = hasValidCronBearer(request.headers.get("authorization"));
    if (!cronAuthorized) {
      const actor = await requireSession();
      await assertPermission(actor, "catalog:manage");
    }

    const processed = await processPendingJobs(10);
    return NextResponse.json({
      processedCount: processed.length,
      jobs: processed,
    });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("Job worker error:", error);
    return NextResponse.json({ error: "Failed to process job queue." }, { status: 500 });
  }
}
