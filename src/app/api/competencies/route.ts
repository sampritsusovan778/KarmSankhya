import { NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, requireSession } from "@/modules/identity";
import {
  COMPETENCY_DOMAINS,
  getUserCompetencyMatrix,
  listCompetencyOntology,
} from "@/modules/competency";

const domainParamSchema = z.enum(COMPETENCY_DOMAINS).optional();

export async function GET(request: Request) {
  try {
    const actor = await requireSession();
    const { searchParams } = new URL(request.url);
    const mode = searchParams.get("mode");

    if (mode === "ontology") {
      const domainRaw = searchParams.get("domain") ?? undefined;
      const parsedDomain = domainParamSchema.safeParse(domainRaw);
      if (!parsedDomain.success) {
        return NextResponse.json({ error: "Invalid domain filter." }, { status: 400 });
      }
      const items = await listCompetencyOntology(actor, parsedDomain.data);
      return NextResponse.json({ items });
    }

    const userId = searchParams.get("userId") ?? undefined;
    const matrix = await getUserCompetencyMatrix(actor, userId);
    return NextResponse.json(matrix);
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("Competency GET error:", error);
    return NextResponse.json({ error: "Failed to load competencies." }, { status: 500 });
  }
}
