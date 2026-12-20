import { NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, requireSession } from "@/modules/identity";
import {
  benchmarkUpsertSchema,
  deleteRoleBenchmark,
  listRoleBenchmarks,
  upsertRoleBenchmark,
} from "@/modules/competency";

const deleteSchema = z.object({ id: z.string().min(1) });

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

export async function DELETE(request: Request) {
  try {
    const actor = await requireSession();
    const body = await request.json().catch(() => null);
    const parsed = deleteSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid benchmark ID." }, { status: 400 });
    }
    const result = await deleteRoleBenchmark(actor, parsed.data.id);
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("Benchmarks DELETE error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to delete benchmark." },
      { status: 400 }
    );
  }
}
