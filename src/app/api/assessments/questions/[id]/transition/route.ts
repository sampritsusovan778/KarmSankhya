import { NextResponse } from "next/server";
import { AuthError, requireSession } from "@/modules/identity";
import { questionTransitionSchema, transitionQuestionStatus } from "@/modules/assessment-ai";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireSession();
    const { id } = await context.params;
    const body = await request.json().catch(() => null);
    const parsed = questionTransitionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid transition payload.", issues: parsed.error.issues },
        { status: 400 }
      );
    }

    const updated = await transitionQuestionStatus(actor, {
      questionId: id,
      ...parsed.data,
    });
    return NextResponse.json({ question: updated });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("Question transition error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Transition failed." },
      { status: 400 }
    );
  }
}
