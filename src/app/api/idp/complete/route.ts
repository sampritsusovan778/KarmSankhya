import { NextResponse } from "next/server";
import { AuthError, requireSession } from "@/modules/identity";
import { completeCatalogCourse, courseCompleteSchema } from "@/modules/catalog-igot";

export async function POST(request: Request) {
  try {
    const actor = await requireSession();
    const body = await request.json().catch(() => null);
    const parsed = courseCompleteSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid completion payload.", issues: parsed.error.issues },
        { status: 400 }
      );
    }

    const result = await completeCatalogCourse(actor, parsed.data);
    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("Course complete error:", error);
    return NextResponse.json({ error: "Failed to complete course." }, { status: 500 });
  }
}
