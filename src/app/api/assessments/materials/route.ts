import { NextResponse } from "next/server";
import { z } from "zod";
import { DocumentParseError } from "@/lib/parsers";
import { AuthError, requireSession } from "@/modules/identity";
import {
  approveTrainingMaterial,
  ingestTrainingMaterial,
  listTrainingMaterials,
  materialUploadSchema,
} from "@/modules/assessment-ai";

const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB
const approveSchema = z.object({ materialId: z.string().min(1) });
const sourceTypeSchema = z.enum(["PDF", "DOCX", "PPTX", "TRANSCRIPT"]);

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
    const contentType = request.headers.get("content-type") ?? "";

    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      const title = String(formData.get("title") ?? "").trim();
      const competencyId = String(formData.get("competencyId") ?? "").trim();
      const sourceTypeRaw = String(formData.get("sourceType") ?? "").trim();
      const parsedType = sourceTypeSchema.safeParse(sourceTypeRaw);
      if (!title || !competencyId || !parsedType.success) {
        return NextResponse.json(
          { error: "title, competencyId, and valid sourceType are required." },
          { status: 400 }
        );
      }

      const fileEntry = formData.get("file");
      if (fileEntry instanceof File && fileEntry.size > 0) {
        if (fileEntry.size > MAX_UPLOAD_BYTES) {
          return NextResponse.json(
            { error: "File exceeds maximum allowed size of 10 MB." },
            { status: 413 }
          );
        }
        const arrayBuf = await fileEntry.arrayBuffer();
        const material = await ingestTrainingMaterial(actor, {
          title,
          fileName: fileEntry.name,
          sourceType: parsedType.data,
          competencyId,
          buffer: Buffer.from(arrayBuf),
        });
        return NextResponse.json({ material }, { status: 201 });
      }

      const content = String(formData.get("content") ?? "").trim();
      const fileName = String(formData.get("fileName") ?? "transcript.txt").trim();
      if (content.length < 40) {
        return NextResponse.json(
          { error: "Upload a file or provide at least 40 characters of text content." },
          { status: 400 }
        );
      }
      const material = await ingestTrainingMaterial(actor, {
        title,
        fileName,
        sourceType: parsedType.data,
        competencyId,
        content,
      });
      return NextResponse.json({ material }, { status: 201 });
    }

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
    if (error instanceof DocumentParseError) {
      return NextResponse.json({ error: error.message }, { status: 422 });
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
