import { NextResponse } from "next/server";
import {
  AuthError,
  adminCreateUserSchema,
  createManagedUser,
  listUsersForAdmin,
  requireSession,
} from "@/modules/identity";

export async function GET(request: Request) {
  try {
    const actor = await requireSession();
    const { searchParams } = new URL(request.url);
    const roleRaw = searchParams.get("role") ?? undefined;
    const role =
      roleRaw === "OFFICIAL" || roleRaw === "TRAINER" || roleRaw === "ADMIN"
        ? roleRaw
        : undefined;
    const isActiveRaw = searchParams.get("isActive");
    const isActive =
      isActiveRaw === "true" ? true : isActiveRaw === "false" ? false : undefined;

    const users = await listUsersForAdmin(actor, {
      role,
      divisionId: searchParams.get("divisionId") ?? undefined,
      cadre: searchParams.get("cadre") ?? undefined,
      isActive,
      q: searchParams.get("q") ?? undefined,
    });
    return NextResponse.json({ users });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("Admin users GET error:", error);
    return NextResponse.json({ error: "Failed to load users." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const actor = await requireSession();
    const body = await request.json().catch(() => null);
    const parsed = adminCreateUserSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid user creation payload.", issues: parsed.error.issues },
        { status: 400 }
      );
    }

    const result = await createManagedUser(actor, parsed.data);
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("Admin users POST error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to create user." },
      { status: 400 }
    );
  }
}
