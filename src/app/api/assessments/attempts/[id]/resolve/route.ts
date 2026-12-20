import { NextResponse } from "next/server";
import { AuthError, requireSession } from "@/modules/identity";
import {
  attemptResolutionSchema,
  resolveProctoredAttempt,
} from "@/modules/assessment-ai";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireSession();
    const { id } = await context.params;
    const body = await request.json().catch(() => null);
    const parsed = attemptResolutionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid resolution payload.", issues: parsed.error.issues },
        { status: 400 }
      );
    }

    const result = await resolveProctoredAttempt(actor, {
      attemptId: id,
      ...parsed.data,
    });
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("Attempt resolution error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Resolution failed." },
      { status: 400 }
    );
  }
}
