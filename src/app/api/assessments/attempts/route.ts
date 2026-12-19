import { NextResponse } from "next/server";
import { AuthError, requireSession } from "@/modules/identity";
import { listAssessmentAttemptsForReview } from "@/modules/assessment-ai";

export async function GET() {
  try {
    const actor = await requireSession();
    const attempts = await listAssessmentAttemptsForReview(actor);
    return NextResponse.json({ attempts });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("Attempts review GET error:", error);
    return NextResponse.json({ error: "Failed to load attempts." }, { status: 500 });
  }
}
