import { NextResponse } from "next/server";
import { AuthError, requireSession } from "@/modules/identity";
import { askStudyCopilot, copilotAskSchema } from "@/modules/copilot";

export async function POST(request: Request) {
  try {
    const actor = await requireSession();
    const body = await request.json().catch(() => null);
    const parsed = copilotAskSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Please enter a question (5–500 characters)." },
        { status: 400 }
      );
    }

    const response = await askStudyCopilot(actor, parsed.data.question);
    return NextResponse.json(response);
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("Copilot POST error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Copilot failed closed." },
      { status: 502 }
    );
  }
}
