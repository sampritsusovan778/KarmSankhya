import { NextResponse } from "next/server";
import { AuthError, requireSession } from "@/modules/identity";
import { examStartSchema, startProctoredExamAttempt } from "@/modules/assessment-ai";

export async function POST(request: Request) {
  try {
    const actor = await requireSession();
    const body = await request.json().catch(() => ({}));
    const parsed = examStartSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid exam start payload.", issues: parsed.error.issues },
        { status: 400 }
      );
    }

    const session = await startProctoredExamAttempt(actor, parsed.data);
    return NextResponse.json(session, { status: 201 });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("Exam start error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to start exam." },
      { status: 400 }
    );
  }
}
