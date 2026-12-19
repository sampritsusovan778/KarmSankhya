import { NextResponse } from "next/server";
import { getSystemHealthStatus } from "@/modules/identity";

export async function GET() {
  try {
    const health = await getSystemHealthStatus();
    return NextResponse.json(health);
  } catch (error) {
    console.error("Health check failed:", error);
    return NextResponse.json({ status: "error" }, { status: 503 });
  }
}
