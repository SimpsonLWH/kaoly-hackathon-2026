// GET /api/hire/vote: the three choke points with evidence, the live tally, this visitor's vote, and the result once closed.
// POST /api/hire/vote { choice }: one vote per visitor session.
import type { NextRequest } from "next/server";
import { jsonWithSession, sessionFrom } from "@/lib/store/http";
import { castVote, isChoice, myVote, tally, VK, type Closed } from "@/lib/hire/vote";
import { currentChokePoints, hireStore } from "@/lib/hire/server";
import { TEMPLATES } from "@/lib/hire/templates";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function state(sid: string) {
  const s = hireStore();
  const [t, mine, closed] = await Promise.all([tally(s), myVote(s, sid), s.get<Closed>(VK.closed)]);
  const choices = currentChokePoints().map((p) => ({ ...p, employee_id: TEMPLATES[p.key].employee_id, watches: TEMPLATES[p.key].watches }));
  return { choices, tally: t, my_vote: mine, closed };
}

export async function GET(req: NextRequest) {
  const s = sessionFrom(req);
  return jsonWithSession(await state(s.sid), s);
}

export async function POST(req: NextRequest) {
  const s = sessionFrom(req);
  const body = (await req.json().catch(() => ({}))) as { choice?: unknown };
  if (!isChoice(body.choice)) return jsonWithSession({ error: "Pick one of the three choices." }, s, { status: 400 });
  const r = await castVote(hireStore(), s.sid, body.choice);
  return jsonWithSession({ ...r, ...(await state(s.sid)) }, s);
}
