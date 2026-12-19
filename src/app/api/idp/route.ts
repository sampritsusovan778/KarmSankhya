import { NextResponse } from "next/server";
import { AuthError, requireSession } from "@/modules/identity";
import {
  generateAndSaveIdp,
  getActiveIdpPlan,
  idpGenerateRequestSchema,
} from "@/modules/catalog-igot";

export async function GET() {
  try {
    const actor = await requireSession();
    const plan = await getActiveIdpPlan(actor);
    return NextResponse.json({ plan });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("IDP GET error:", error);
    return NextResponse.json({ error: "Failed to load IDP." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const actor = await requireSession();
    const body = await request.json().catch(() => null);
    const parsed = idpGenerateRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid IDP parameters.", issues: parsed.error.issues },
        { status: 400 }
      );
    }

    const result = await generateAndSaveIdp(actor, parsed.data);
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("IDP POST error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to generate IDP." },
      { status: 400 }
    );
  }
}
