import { NextResponse } from "next/server";
import { AuthError, requireSession } from "@/modules/identity";
import { enqueueCatalogReconciliation, listSyncHistory } from "@/modules/catalog-igot";

export async function GET() {
  try {
    const actor = await requireSession();
    const history = await listSyncHistory(actor);
    return NextResponse.json(history);
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("Sync history GET error:", error);
    return NextResponse.json({ error: "Failed to load sync history." }, { status: 500 });
  }
}

export async function POST() {
  try {
    const actor = await requireSession();
    const job = await enqueueCatalogReconciliation(actor);
    return NextResponse.json({ job }, { status: 202 });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("Sync enqueue POST error:", error);
    return NextResponse.json({ error: "Failed to enqueue reconciliation." }, { status: 500 });
  }
}
