import { NextResponse } from "next/server";
import { AuthError, requireSession } from "@/modules/identity";
import {
  createManualDraftMcq,
  manualQuestionSchema,
} from "@/modules/assessment-ai";

export async function POST(request: Request) {
  try {
    const actor = await requireSession();
    const body = await request.json().catch(() => null);
    const parsed = manualQuestionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid manual MCQ payload.", issues: parsed.error.issues },
        { status: 400 }
      );
    }

    const question = await createManualDraftMcq(actor, parsed.data);
    return NextResponse.json({ question }, { status: 201 });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("Manual MCQ creation error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to create draft MCQ." },
      { status: 400 }
    );
  }
}
