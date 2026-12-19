import { NextResponse } from "next/server";
import { AuthError, requireSession } from "@/modules/identity";
import { enrollInIdpCourse, idpEnrollSchema } from "@/modules/catalog-igot";

export async function POST(request: Request) {
  try {
    const actor = await requireSession();
    const body = await request.json().catch(() => null);
    const parsed = idpEnrollSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid enrollment payload.", issues: parsed.error.issues },
        { status: 400 }
      );
    }

    const result = await enrollInIdpCourse(actor, parsed.data);
    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("IDP enroll error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to enroll." },
      { status: 400 }
    );
  }
}
