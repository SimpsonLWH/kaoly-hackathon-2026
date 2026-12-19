// POST /api/approvals/<id>/approve | /api/approvals/<id>/reject  body: { reason? }
// One endpoint for the whole approval queue. Tom quotes go to Tom's state machine;
// billing items go to the billing chaser. Repeats are no-ops.
import type { NextRequest } from "next/server";
import { jsonWithSession, sessionFrom } from "@/lib/store/http";
import { decide } from "@/lib/approvals/queue";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest, ctx: { params: Promise<{ id: string; action: string }> }) {
  const s = sessionFrom(req);
  const { id, action } = await ctx.params;
  if (action !== "approve" && action !== "reject") return jsonWithSession({ ok: false, error: "unknown action" }, s, { status: 404 });
  let reason = "";
  try {
    const b = (await req.json()) as { reason?: unknown };
    if (typeof b?.reason === "string") reason = b.reason.slice(0, 500);
  } catch { /* empty body is fine */ }
  const r = await decide(decodeURIComponent(id), action, s.fresh ? null : s.sid, reason);
  return jsonWithSession(r.body, s, { status: r.status });
}
