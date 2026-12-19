// GET /api/askhire: the detected bottlenecks as cards (number, one line, hired or not, first doc if any).
import { NextResponse } from "next/server";
import { getStore } from "@/lib/store";
import { bottlenecks } from "@/lib/askhire/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({ bottlenecks: await bottlenecks(getStore()) });
}
