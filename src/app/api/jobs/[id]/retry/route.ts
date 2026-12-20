import { NextResponse } from "next/server";
import { retryJobById } from "@/lib/jobs/worker";
import { AuthError, requireSession } from "@/modules/identity";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireSession();
    const { id } = await context.params;
    const job = await retryJobById(actor, id);
    return NextResponse.json({ job });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("Job retry error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to retry job." },
      { status: 400 }
    );
  }
}
