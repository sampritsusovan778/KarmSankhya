import { NextResponse } from "next/server";
import { AuthError, requireSession } from "@/modules/identity";
import { generateDraftMcqsFromChunk, generateMcqRequestSchema } from "@/modules/assessment-ai";

export async function POST(request: Request) {
  try {
    const actor = await requireSession();
    const body = await request.json().catch(() => null);
    const parsed = generateMcqRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid generation payload.", issues: parsed.error.issues },
        { status: 400 }
      );
    }

    const result = await generateDraftMcqsFromChunk(actor, parsed.data);
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("MCQ generate error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to generate MCQs." },
      { status: 502 }
    );
  }
}
