import type { NextRequest } from "next/server";
import { jsonWithSession } from "@/lib/store/http";
import { getTomDeps } from "@/lib/tom/server";
import { defaultLlm } from "@/lib/tom/llm";
import { EMPLOYEE_RE } from "@/lib/voice/profile";
import { preview, TEXT_KINDS, type TextKind } from "@/lib/voice/preview";
import { voiceSession } from "@/lib/voice/http";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const s = voiceSession(req);
  const b = ((await req.json().catch(() => null)) ?? {}) as { employeeId?: unknown; text_kind?: unknown };
  const employeeId = typeof b.employeeId === "string" ? b.employeeId : "emp_tom_01";
  const kind = (TEXT_KINDS as unknown[]).includes(b.text_kind) ? (b.text_kind as TextKind) : "cover_note";
  if (!EMPLOYEE_RE.test(employeeId)) return jsonWithSession({ error: "bad employee id" }, s, { status: 400 });
  const deps = getTomDeps();
  return jsonWithSession(await preview({ store: deps.store, data: deps.data, llm: defaultLlm(), sid: s.sid, employeeId, kind }), s);
}
