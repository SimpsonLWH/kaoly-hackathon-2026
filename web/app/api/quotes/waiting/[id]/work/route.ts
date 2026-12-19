import { NextResponse } from "next/server";
import { intakeWaitingQuote } from "@/lib/tom/machine";
import { getTomDeps, newSessionId, readSession, sessionCookie } from "@/lib/tom/server";
import { caseInput, findWaiting } from "@/lib/quotes/waiting";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// POST /api/quotes/waiting/[id]/work: Tom opens a case from that real row and runs his usual steps.
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const q = findWaiting(id);
  if (!q) return NextResponse.json({ ok: false, error: "This quote is not on the waiting list." }, { status: 404 });
  const existing = readSession(req);
  const sid = existing ?? newSessionId();
  const r = await intakeWaitingQuote(getTomDeps(), sid, caseInput(q));
  const res = NextResponse.json(r.ok ? { ok: true, already: r.already ?? false, case_id: r.view.case.id, view: r.view } : r, { status: r.status });
  if (!existing) res.headers.append("set-cookie", sessionCookie(sid));
  return res;
}
