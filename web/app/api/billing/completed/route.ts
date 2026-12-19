import { NextResponse } from "next/server";
import { listCompleted, WORK_TYPES } from "@/lib/billing/check";

export const runtime = "nodejs";

// GET /api/billing/completed?q=&branch=paris|lyon&type=<work type>&date=YYYY-MM-DD : recent completed jobs, newest first (max 50).
export async function GET(req: Request) {
  const u = new URL(req.url);
  const p = (k: string) => u.searchParams.get(k)?.slice(0, 80) || undefined;
  const r = listCompleted({ q: p("q"), branch: p("branch"), type: p("type"), date: p("date") });
  return NextResponse.json({ ok: true, types: WORK_TYPES, ...r });
}
