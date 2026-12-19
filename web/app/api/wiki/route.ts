import { NextResponse } from "next/server";
import { getIndex, listPages } from "@/lib/wiki";

export const runtime = "nodejs";

/** GET /api/wiki?type=topic&employee=emp_tom_01 — page list. */
export async function GET(req: Request) {
  const u = new URL(req.url);
  const pages = listPages({ type: u.searchParams.get("type") ?? undefined, employee: u.searchParams.get("employee") ?? undefined });
  const ix = getIndex();
  return NextResponse.json({ built_at: ix.built_at, export_date: ix.export_date, count: pages.length, pages });
}
