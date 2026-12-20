import { NextResponse } from "next/server";
import {
  AuthError,
  adminUpdateUserSchema,
  requireSession,
  updateUserGovernance,
} from "@/modules/identity";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireSession();
    const { id } = await context.params;
    const body = await request.json().catch(() => null);
    const parsed = adminUpdateUserSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid user update payload.", issues: parsed.error.issues },
        { status: 400 }
      );
    }

    const user = await updateUserGovernance(actor, id, parsed.data);
    return NextResponse.json({ user });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("Admin user PATCH error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to update user." },
      { status: 400 }
    );
  }
}
