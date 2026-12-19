import { NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, requireSession } from "@/modules/identity";
import { commitHrmsImport, previewHrmsImport } from "@/modules/competency";

const importRequestSchema = z.discriminatedUnion("format", [
  z.object({
    format: z.literal("csv"),
    action: z.enum(["preview", "commit"]),
    content: z.string().min(1),
  }),
  z.object({
    format: z.literal("json"),
    action: z.enum(["preview", "commit"]),
    records: z.array(z.unknown()).min(1),
  }),
]);

export async function POST(request: Request) {
  try {
    const actor = await requireSession();
    const body = await request.json().catch(() => null);
    const parsed = importRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid import payload.", issues: parsed.error.issues },
        { status: 400 }
      );
    }

    if (parsed.data.action === "preview") {
      const preview =
        parsed.data.format === "csv"
          ? await previewHrmsImport(actor, { format: "csv", content: parsed.data.content })
          : await previewHrmsImport(actor, { format: "json", records: parsed.data.records });
      return NextResponse.json(preview);
    }

    const result =
      parsed.data.format === "csv"
        ? await commitHrmsImport(actor, { format: "csv", content: parsed.data.content })
        : await commitHrmsImport(actor, { format: "json", records: parsed.data.records });
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("HRMS import POST error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to process HRMS import." },
      { status: 400 }
    );
  }
}
