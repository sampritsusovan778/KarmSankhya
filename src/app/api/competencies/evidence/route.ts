import { NextResponse } from "next/server";
import { AuthError, requireSession } from "@/modules/identity";
import { appendCompetencyEvidence, evidenceAppendSchema } from "@/modules/competency";

export async function POST(request: Request) {
  try {
    const actor = await requireSession();
    const body = await request.json().catch(() => null);
    const parsed = evidenceAppendSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid evidence payload.", issues: parsed.error.issues },
        { status: 400 }
      );
    }

    const entry = await appendCompetencyEvidence(actor, parsed.data);
    return NextResponse.json({ entry }, { status: 201 });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("Evidence POST error:", error);
    return NextResponse.json({ error: "Failed to append evidence." }, { status: 500 });
  }
}
