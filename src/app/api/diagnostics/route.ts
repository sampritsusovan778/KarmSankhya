import { NextResponse } from "next/server";
import { AuthError, requireSession } from "@/modules/identity";
import { getDiagnosticBlueprint } from "@/modules/competency";

export async function GET(request: Request) {
  try {
    const actor = await requireSession();
    const { searchParams } = new URL(request.url);
    const code = searchParams.get("code");
    if (!code) {
      return NextResponse.json({ error: "Missing competency code." }, { status: 400 });
    }
    const blueprint = await getDiagnosticBlueprint(actor, code);
    return NextResponse.json(blueprint);
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("Diagnostics GET error:", error);
    return NextResponse.json({ error: "Failed to load diagnostic." }, { status: 500 });
  }
}
