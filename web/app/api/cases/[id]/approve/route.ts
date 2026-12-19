import { NextResponse } from "next/server";
import { approve, getCaseView } from "@/lib/tom/machine";
import { canView, getTomDeps } from "@/lib/tom/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// POST /api/cases/[id]/approve. Idempotent: a repeat call returns { already: true } and changes nothing.
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const deps = getTomDeps();
  const view = await getCaseView(deps.store, id);
  if (!view || !canView(view, req)) return NextResponse.json({ ok: false, error: "not found" }, { status: 404 });
  const r = await approve(deps, id, "visitor");
  return NextResponse.json(r, { status: r.status });
}
