import { NextResponse } from "next/server";
import { intakeBakery } from "@/lib/tom/machine";
import { getTomDeps, newSessionId, readSession, sessionCookie } from "@/lib/tom/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// POST /api/bakery: "Your bakery freezer died. Ask Tom." Creates (or returns) this visitor's case.
export async function POST(req: Request) {
  const existing = readSession(req);
  const sid = existing ?? newSessionId();
  const r = await intakeBakery(getTomDeps(), sid);
  const res = NextResponse.json(r.ok ? { ok: true, already: r.already ?? false, case_id: r.view.case.id, view: r.view } : r, { status: r.status });
  if (!existing) res.headers.append("set-cookie", sessionCookie(sid));
  return res;
}
