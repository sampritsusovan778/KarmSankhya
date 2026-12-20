import { NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, requireSession } from "@/modules/identity";
import { listCatalogItems } from "@/modules/catalog-igot";

const sourceSchema = z
  .enum(["IGOT_KARMAYOGI", "NSSTA_TPAC", "OPEN_SOURCE", "YOUTUBE_LECTURE"])
  .optional();

export async function GET(request: Request) {
  try {
    const actor = await requireSession();
    const { searchParams } = new URL(request.url);
    const sourceRaw = searchParams.get("source") ?? undefined;
    const parsedSource = sourceSchema.safeParse(sourceRaw);
    if (!parsedSource.success) {
      return NextResponse.json({ error: "Invalid source filter." }, { status: 400 });
    }
    const items = await listCatalogItems(actor, parsedSource.data);
    return NextResponse.json({ items });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("Catalog GET error:", error);
    return NextResponse.json({ error: "Failed to load catalog." }, { status: 500 });
  }
}
