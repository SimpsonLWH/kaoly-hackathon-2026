// POST /api/email/send: operator-only. Sends one reviewed reply to the case's verified sender, on their thread.
// Body: { case_id, idempotency_key, text, quote?: { quote_id, lines: PdfQuoteLine[], missing: string[] } }
// The recipient, sender and headers come from server state, never from this body.
import { NextResponse } from "next/server";
import { emailStore, operatorAuthorized, outboundConfig, outboundProviderFromEnv } from "@/lib/email/config";
import { sendReply } from "@/lib/email/outbound";
import { buildDemoQuotePdf, type PdfQuoteLine } from "@/lib/email/pdf";
import { keys } from "@/lib/email/binding";
import type { CaseBinding } from "@/lib/email/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const STATUS: Record<string, number> = { sent: 200, simulated: 200, already: 200, in_progress: 409, refused: 422, failed: 502 };

export async function POST(request: Request) {
  const env = process.env;
  if (!operatorAuthorized(request.headers.get("authorization"), env)) return NextResponse.json({ ok: false }, { status: 401 });
  let b: { case_id?: unknown; idempotency_key?: unknown; text?: unknown; quote?: { quote_id?: unknown; lines?: unknown; missing?: unknown } };
  try {
    b = await request.json();
  } catch {
    return NextResponse.json({ ok: false, reason: "bad_json" }, { status: 400 });
  }
  if (typeof b.case_id !== "string" || typeof b.idempotency_key !== "string" || typeof b.text !== "string")
    return NextResponse.json({ ok: false, reason: "bad_request" }, { status: 400 });
  const store = emailStore();
  let pdf: { filename: string; content: Uint8Array } | undefined;
  if (b.quote && typeof b.quote.quote_id === "string" && Array.isArray(b.quote.lines)) {
    const code = await store.get<string>(keys.caseCode(b.case_id));
    const binding = code ? await store.get<CaseBinding>(keys.code(code)) : null;
    const lines = (b.quote.lines as PdfQuoteLine[]).slice(0, 40).map((l) => ({
      label: String(l.label).slice(0, 120),
      qty: Number(l.qty) || 0,
      unit_cents: Math.round(Number(l.unit_cents) || 0),
      source: l.source ? String(l.source).slice(0, 160) : null,
    }));
    const missing = Array.isArray(b.quote.missing) ? (b.quote.missing as unknown[]).slice(0, 20).map((m) => String(m).slice(0, 160)) : [];
    pdf = {
      filename: `demo-quote-${b.quote.quote_id}.pdf`,
      content: buildDemoQuotePdf({ quote_id: b.quote.quote_id.slice(0, 40), case_code: binding?.code, lines, missing, date: new Date().toISOString().slice(0, 10) }),
    };
  }
  const outcome = await sendReply(
    { case_id: b.case_id, idempotency_key: b.idempotency_key, text: b.text, pdf },
    { store, provider: outboundProviderFromEnv(env), config: outboundConfig(env) },
  );
  const safe = "record" in outcome ? { state: outcome.record.state, sent_at: outcome.record.sent_at ?? null, attempts: outcome.record.attempts } : {};
  return NextResponse.json({ ok: outcome.status !== "refused" && outcome.status !== "failed", status: outcome.status, reason: "reason" in outcome ? outcome.reason : undefined, ...safe }, { status: STATUS[outcome.status] ?? 500 });
}
