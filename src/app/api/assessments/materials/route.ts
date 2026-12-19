import { NextResponse } from "next/server";
import { AuthError, requireSession } from "@/modules/identity";
import {
  approveTrainingMaterial,
  ingestTrainingMaterial,
  listTrainingMaterials,
  materialUploadSchema,
} from "@/modules/assessment-ai";
import { z } from "zod";

const approveSchema = z.object({ materialId: z.string().min(1) });

export async function GET() {
  try {
    const actor = await requireSession();
    const materials = await listTrainingMaterials(actor);
    return NextResponse.json({ materials });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("Materials GET error:", error);
    return NextResponse.json({ error: "Failed to load materials." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const actor = await requireSession();
    const body = await request.json().catch(() => null);
    const parsed = materialUploadSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid material payload.", issues: parsed.error.issues },
        { status: 400 }
      );
    }
    const material = await ingestTrainingMaterial(actor, parsed.data);
    return NextResponse.json({ material }, { status: 201 });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("Materials POST error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to ingest material." },
      { status: 400 }
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const actor = await requireSession();
    const body = await request.json().catch(() => null);
    const parsed = approveSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid materialId." }, { status: 400 });
    }
    const material = await approveTrainingMaterial(actor, parsed.data.materialId);
    return NextResponse.json({ material });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("Materials PATCH error:", error);
    return NextResponse.json({ error: "Failed to approve material." }, { status: 400 });
  }
}
