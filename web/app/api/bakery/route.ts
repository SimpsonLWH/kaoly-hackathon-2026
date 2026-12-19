import { NextResponse } from "next/server";
import { intakeBakery, intakeRequest } from "@/lib/tom/machine";
import { getTomDeps, newSessionId, readSession, sessionCookie } from "@/lib/tom/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// POST /api/bakery: with {text, request_id} Tom quotes that request; with no body, the default bakery example.
export async function POST(req: Request) {
  const existing = readSession(req);
  const sid = existing ?? newSessionId();
  const body = (await req.json().catch(() => ({}))) as { text?: unknown; request_id?: unknown };
  const text = typeof body.text === "string" ? body.text.trim() : "";
  // With words: a new case priced from them. Without: the default bakery example.
  const r = text
    ? await intakeRequest(getTomDeps(), sid, text, { requestId: typeof body.request_id === "string" ? body.request_id : null })
    : await intakeBakery(getTomDeps(), sid);
  const res = NextResponse.json(r.ok ? { ok: true, already: r.already ?? false, case_id: r.view.case.id, view: r.view } : r, { status: r.status });
  if (!existing) res.headers.append("set-cookie", sessionCookie(sid));
  return res;
}
