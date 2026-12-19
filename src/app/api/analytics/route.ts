import { NextResponse } from "next/server";
import { AuthError, requireSession } from "@/modules/identity";
import {
  getAdminDashboardData,
  getLearnerDashboardData,
  getTrainerDashboardData,
} from "@/modules/analytics";

export async function GET(request: Request) {
  try {
    const actor = await requireSession();
    const { searchParams } = new URL(request.url);
    const scope = searchParams.get("scope") ?? actor.role;

    if (scope === "ADMIN") {
      const data = await getAdminDashboardData(actor);
      return NextResponse.json({ scope: "ADMIN", data });
    }
    if (scope === "TRAINER") {
      const data = await getTrainerDashboardData(actor);
      return NextResponse.json({ scope: "TRAINER", data });
    }
    const data = await getLearnerDashboardData(actor);
    return NextResponse.json({ scope: "OFFICIAL", data });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("Analytics GET error:", error);
    return NextResponse.json({ error: "Failed to load analytics." }, { status: 500 });
  }
}
