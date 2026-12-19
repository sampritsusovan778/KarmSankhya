import crypto from "crypto";
import { NextResponse } from "next/server";
import { ingestIgotWebhookEvent, sunbirdCatalogEventSchema } from "@/modules/catalog-igot";

function verifyWebhookSecret(headerSecret: string | null): boolean {
  const expected = process.env.IGOT_WEBHOOK_SECRET;
  if (!expected) return false;
  if (!headerSecret) return false;
  const a = Buffer.from(headerSecret);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export async function POST(request: Request) {
  const headerSecret = request.headers.get("x-igot-webhook-secret");
  if (!verifyWebhookSecret(headerSecret)) {
    return NextResponse.json({ error: "Invalid webhook secret." }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const parsed = sunbirdCatalogEventSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid Sunbird/iGOT event contract.", issues: parsed.error.issues },
      { status: 400 }
    );
  }

  try {
    const result = await ingestIgotWebhookEvent(parsed.data);
    return NextResponse.json(result, { status: result.deduplicated ? 200 : 201 });
  } catch (error) {
    console.error("iGOT webhook error:", error);
    return NextResponse.json({ error: "Failed to process webhook." }, { status: 500 });
  }
}
