import { NextResponse } from "next/server";
import { AuthError, requireSession } from "@/modules/identity";
import {
  examSubmitSchema,
  getActiveExamQuestions,
  submitGovernedExam,
} from "@/modules/assessment-ai";

export async function GET() {
  try {
    const actor = await requireSession();
    const questions = await getActiveExamQuestions(actor);
    return NextResponse.json({ questions });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("Exam GET error:", error);
    return NextResponse.json({ error: "Failed to load exam questions." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const actor = await requireSession();
    const body = await request.json().catch(() => null);
    const parsed = examSubmitSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid exam submission.", issues: parsed.error.issues },
        { status: 400 }
      );
    }

    const result = await submitGovernedExam(actor, parsed.data);
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("Exam POST error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to submit exam." },
      { status: 400 }
    );
  }
}
