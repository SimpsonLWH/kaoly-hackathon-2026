import { NextResponse } from "next/server";
import { searchWiki } from "@/lib/wiki";

export const runtime = "nodejs";

/** GET /api/wiki/search?q=...&employee=emp_tom_01&type=topic&limit=10 — BM25 ranking over pages. */
export async function GET(req: Request) {
  const u = new URL(req.url);
  const q = (u.searchParams.get("q") ?? "").trim();
  if (!q) return NextResponse.json({ error: "missing_q" }, { status: 400 });
  const limit = Math.min(50, Math.max(1, Number(u.searchParams.get("limit")) || 10));
  const hits = searchWiki(q, { limit, employee: u.searchParams.get("employee") ?? undefined, type: u.searchParams.get("type") ?? undefined });
  return NextResponse.json({ q, count: hits.length, hits });
}
