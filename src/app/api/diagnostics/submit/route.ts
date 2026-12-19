import { NextResponse } from "next/server";
import { AuthError, requireSession } from "@/modules/identity";
import { diagnosticSubmitSchema, submitDiagnosticAttempt } from "@/modules/competency";

export async function POST(request: Request) {
  try {
    const actor = await requireSession();
    const body = await request.json().catch(() => null);
    const parsed = diagnosticSubmitSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid diagnostic submission.", issues: parsed.error.issues },
        { status: 400 }
      );
    }

    const result = await submitDiagnosticAttempt(actor, parsed.data);
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("Diagnostic submit error:", error);
    return NextResponse.json({ error: "Failed to submit diagnostic." }, { status: 500 });
  }
}
