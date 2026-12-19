import { NextResponse } from "next/server";
import { AuthError, requireSession } from "@/modules/identity";
import {
  benchmarkUpsertSchema,
  listRoleBenchmarks,
  upsertRoleBenchmark,
} from "@/modules/competency";

export async function GET() {
  try {
    const actor = await requireSession();
    const benchmarks = await listRoleBenchmarks(actor);
    return NextResponse.json({ benchmarks });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("Benchmarks GET error:", error);
    return NextResponse.json({ error: "Failed to load benchmarks." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const actor = await requireSession();
    const body = await request.json().catch(() => null);
    const parsed = benchmarkUpsertSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid benchmark payload.", issues: parsed.error.issues },
        { status: 400 }
      );
    }

    const record = await upsertRoleBenchmark(actor, parsed.data);
    return NextResponse.json({ benchmark: record }, { status: 201 });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("Benchmarks POST error:", error);
    return NextResponse.json({ error: "Failed to save benchmark." }, { status: 500 });
  }
}
