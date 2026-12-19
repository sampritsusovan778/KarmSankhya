import { NextResponse } from "next/server";
import { AuthError, requireSession } from "@/modules/identity";
import { examViolationSchema, logExamViolation } from "@/modules/assessment-ai";

export async function POST(request: Request) {
  try {
    const actor = await requireSession();
    const body = await request.json().catch(() => null);
    const parsed = examViolationSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid violation payload.", issues: parsed.error.issues },
        { status: 400 }
      );
    }

    const result = await logExamViolation(actor, parsed.data);
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("Violation log error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to log violation." },
      { status: 400 }
    );
  }
}
