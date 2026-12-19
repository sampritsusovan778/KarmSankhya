import { NextResponse } from "next/server";
import { AuthError, requireSession } from "@/modules/identity";
import { getUserGapReport } from "@/modules/competency";

export async function GET(request: Request) {
  try {
    const actor = await requireSession();
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get("userId") ?? undefined;
    const report = await getUserGapReport(actor, userId);
    return NextResponse.json(report);
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("Gaps GET error:", error);
    return NextResponse.json({ error: "Failed to calculate skill gaps." }, { status: 500 });
  }
}
