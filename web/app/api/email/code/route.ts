// POST /api/email/code: return the short code that binds a visitor's email to their case.
// Body: { case_id, session_id }. The case must exist in the store under "case:<id>" with the same session_id.
// The response holds the public rail address and subject, never another visitor's data.
import { NextResponse } from "next/server";
import type { Case } from "@/lib/contract";
import { codeForCase, subjectWithCode } from "@/lib/email/binding";
import { emailStatus, emailStore } from "@/lib/email/config";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  let b: { case_id?: unknown; session_id?: unknown };
  try {
    b = await request.json();
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
  if (typeof b.case_id !== "string" || typeof b.session_id !== "string") return NextResponse.json({ ok: false }, { status: 400 });
  const store = emailStore();
  const c = await store.get<Case>(`case:${b.case_id}`);
  if (!c || c.session_id !== b.session_id) return NextResponse.json({ ok: false }, { status: 404 });
  const binding = await codeForCase(store, b.case_id, b.session_id);
  const status = emailStatus(process.env);
  return NextResponse.json({
    ok: true,
    code: `KAO-${binding.code}`,
    subject: subjectWithCode(binding.code),
    address: status.mode === "live_email" ? (process.env.EMAIL_FROM ?? null) : null,
    mode: status.mode,
  });
}
