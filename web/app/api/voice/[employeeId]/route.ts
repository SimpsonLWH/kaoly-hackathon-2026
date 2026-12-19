import type { NextRequest } from "next/server";
import { getStore } from "@/lib/store";
import { jsonWithSession } from "@/lib/store/http";
import { EMPLOYEE_RE, getVoice, parseVoiceInput, setVoice } from "@/lib/voice/profile";
import { voiceSession } from "@/lib/voice/http";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ employeeId: string }> };

export async function GET(req: NextRequest, ctx: Ctx) {
  const { employeeId } = await ctx.params;
  const s = voiceSession(req);
  if (!EMPLOYEE_RE.test(employeeId)) return jsonWithSession({ error: "bad employee id" }, s, { status: 400 });
  return jsonWithSession({ employee_id: employeeId, profile: await getVoice(getStore(), s.sid, employeeId) }, s);
}

export async function POST(req: NextRequest, ctx: Ctx) {
  const { employeeId } = await ctx.params;
  const s = voiceSession(req);
  if (!EMPLOYEE_RE.test(employeeId)) return jsonWithSession({ error: "bad employee id" }, s, { status: 400 });
  const input = parseVoiceInput(await req.json().catch(() => null));
  if (typeof input === "string") return jsonWithSession({ error: input }, s, { status: 400 });
  const r = await setVoice(getStore(), s.sid, employeeId, input);
  if (!r.ok) return jsonWithSession({ error: r.error }, s, { status: r.status });
  return jsonWithSession({ employee_id: employeeId, profile: r.profile }, s);
}
