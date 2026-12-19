import { NextResponse } from "next/server";
import { getTomDeps, readSession } from "@/lib/tom/server";
import { TOOL_NAMES, type ToolName } from "@/lib/speech/agent";
import { normalizeLang } from "@/lib/speech/eleven";
import { takeToolCall } from "@/lib/speech/limits";
import { runTool } from "@/lib/speech/tools";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

// POST /api/speech/tool { name, language, question?, description?, confirmed? }: the realtime agent's client tools land
// here from the visitor's browser, with the visitor's session cookie. Runs the AI employee's pipeline for that session only.
export async function POST(req: Request) {
  const sid = readSession(req);
  if (!sid) return NextResponse.json({ ok: false, error: "no session" }, { status: 401 });
  const body = (await req.json().catch(() => ({}))) as { name?: string; language?: string; question?: unknown; description?: unknown; utterance?: unknown; confirmed?: unknown; role?: unknown };
  if (!TOOL_NAMES.includes(body.name as ToolName)) return NextResponse.json({ ok: false, error: "unknown tool" }, { status: 400 });
  const deps = getTomDeps();
  if (!(await takeToolCall(deps.store, sid))) return NextResponse.json({ ok: false, error: "too many requests" }, { status: 429 });
  const r = await runTool(deps, sid, body.name as ToolName, normalizeLang(body.language), {
    question: typeof body.question === "string" ? body.question.slice(0, 500) : undefined,
    description: typeof body.description === "string" ? body.description.slice(0, 500) : undefined,
    utterance: typeof body.utterance === "string" ? body.utterance.slice(0, 500) : undefined,
    confirmed: body.confirmed === true,
    role: typeof body.role === "string" ? body.role.slice(0, 60) : undefined,
  });
  console.info(`[speech] tool name=${body.name} ok=${r.ok} employee=${r.employee} state=${r.quote_state}`);
  return NextResponse.json(r);
}
