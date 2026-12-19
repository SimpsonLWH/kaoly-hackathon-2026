import { NextResponse } from "next/server";
import { getCaseView } from "@/lib/tom/machine";
import { caseFollowUp } from "@/lib/tom/followUp";
import { canView, getTomDeps } from "@/lib/tom/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// POST /api/cases/[id]/reply { text }. A message typed in a case thread: Tom answers for this case (new fault detail
// re-prices the quote; a timing question goes to Dispatch with a free slot). Returns { ok, kind, reply, view }.
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const deps = getTomDeps();
  const view = await getCaseView(deps.store, id);
  if (!view || !canView(view, req)) return NextResponse.json({ ok: false, error: "not found" }, { status: 404 });
  const body = (await req.json().catch(() => ({}))) as { text?: unknown };
  const text = typeof body.text === "string" ? body.text.trim() : "";
  if (!text) return NextResponse.json({ ok: false, error: "send a text field" }, { status: 400 });
  const r = await caseFollowUp(deps, id, text);
  if (!r) return NextResponse.json({ ok: false, error: "not found" }, { status: 404 });
  return NextResponse.json(r);
}
