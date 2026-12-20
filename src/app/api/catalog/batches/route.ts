import { NextResponse } from "next/server";
import { AuthError, requireSession } from "@/modules/identity";
import {
  createOrUpdateTrainingBatch,
  trainingBatchUpsertSchema,
} from "@/modules/catalog-igot";

export async function POST(request: Request) {
  try {
    const actor = await requireSession();
    const body = await request.json().catch(() => null);
    const parsed = trainingBatchUpsertSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid TPAC batch payload.", issues: parsed.error.issues },
        { status: 400 }
      );
    }
    const batch = await createOrUpdateTrainingBatch(actor, parsed.data);
    return NextResponse.json({ batch }, { status: 201 });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("TPAC batch POST error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to save TPAC batch." },
      { status: 400 }
    );
  }
}
