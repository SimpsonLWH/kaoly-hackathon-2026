// Outbound replies. Rules:
// - OUTBOUND_ENABLED must be "true", or nothing leaves (the send is recorded as "simulated").
// - Recipients come only from the thread's participants (authenticated senders who wrote on it). To = latest sender,
//   Cc = the other participants. The caller cannot set To, CC, BCC or From. A To/Cc address that never wrote gets nothing.
// - The reply goes on the sender's own thread: In-Reply-To and References point at their latest message.
// - No address from data/ ever receives mail.
// - One idempotency key = one send. A repeat returns the first result. "unknown" is never retried, because the mail may be out.
import type { Store } from "../contract";
import { appendOutbound, codeForCase, keys, participantsOf } from "./binding";
import { isDataAddress } from "./blocklist";
import { emailEvent, type Emit, storeEmitter } from "./feed";
import { LIMITS, withinLimit } from "./guards";
import type { CaseThread, EmailProvider, OutboundAttachment, OutboundRecord } from "./types";

export const MAX_OUT_TEXT = 10_000;
export const MAX_OUT_PDF_BYTES = 2 * 1024 * 1024;

export interface OutboundConfig {
  enabled: boolean;
  /** Verified sender address of the rail, e.g. "tom@mail.example.dev". */
  from: string;
  fromName?: string;
  domain: string;
  /** When set, outbound reaches only these addresses (lower case). */
  allowlist?: string[];
  /** Operator copy (EMAIL_OPERATOR_CC), e.g. the business owner. Added to Cc on every reply. Never from mail content. */
  operatorCc?: string;
}

export interface ReplyRequest {
  case_id: string;
  /** Stable key for this logical send, e.g. "approval:<item_id>". */
  idempotency_key: string;
  text: string;
  pdf?: { filename: string; content: Uint8Array };
  /** Feed label for the send. Must not contain addresses or body text. */
  label?: string;
}

export type ReplyOutcome =
  | { status: "sent"; record: OutboundRecord }
  | { status: "simulated"; record: OutboundRecord }
  | { status: "already"; record: OutboundRecord }
  | { status: "in_progress" }
  | { status: "refused"; reason: "no_thread" | "data_address" | "rate_limited" | "too_large" | "bad_request" | "not_configured" | "not_allowed" }
  | { status: "failed"; record: OutboundRecord };

export interface OutboundDeps {
  store: Store;
  provider: EmailProvider | null;
  config: OutboundConfig;
  emit?: Emit;
  now?: () => Date;
}

function replySubject(subject: string, code?: string | null): string {
  let s = subject.trim() || "Your request";
  if (!/^re:/i.test(s)) s = `Re: ${s}`;
  if (code && !s.toUpperCase().includes(`KAO-${code.toUpperCase()}`)) s = `${s} [KAO-${code}]`;
  return s;
}

/** Recipients of a reply on this thread: To = latest sender, Cc = other participants. Data addresses and addresses
 *  outside the optional env allow-list are removed. Returns null when the To address is not allowed. */
export async function threadRecipients(thread: CaseThread, allowlist?: string[], operatorCc?: string): Promise<{ to: string; cc: string[] } | { refused: "data_address" | "not_allowed" | "no_thread" }> {
  const parts = participantsOf(thread).map((a) => a.toLowerCase());
  const latest = (thread.last_sender ?? thread.sender ?? "").toLowerCase();
  if (!latest || !parts.includes(latest)) return { refused: "no_thread" };
  const ok = (a: string) => !allowlist?.length || allowlist.includes(a);
  if (await isDataAddress(latest)) return { refused: "data_address" };
  if (!ok(latest)) return { refused: "not_allowed" };
  const cc: string[] = [];
  const op = operatorCc?.trim().toLowerCase();
  for (const a of op ? [...parts, op] : parts) {
    if (a === latest || cc.includes(a) || !ok(a)) continue;
    if (await isDataAddress(a)) continue;
    cc.push(a);
  }
  return { to: latest, cc };
}

function newMessageId(domain: string): string {
  return `<${crypto.randomUUID()}@${domain}>`;
}

export function threadHeaders(thread: CaseThread, messageId: string): Record<string, string> {
  const refs = [...thread.message_ids];
  if (!refs.includes(thread.last_inbound_id)) refs.push(thread.last_inbound_id);
  return {
    "Message-ID": messageId,
    "In-Reply-To": thread.last_inbound_id,
    References: refs.slice(-20).join(" "),
    "Auto-Submitted": "auto-replied",
    "X-Auto-Response-Suppress": "All",
    "X-Kaoly-Rail": "1",
  };
}

export async function sendReply(req: ReplyRequest, deps: OutboundDeps): Promise<ReplyOutcome> {
  const { store, config } = deps;
  const now = deps.now?.() ?? new Date();
  const iso = now.toISOString();
  if (!req.case_id || !req.idempotency_key || !req.text.trim()) return { status: "refused", reason: "bad_request" };
  if (req.text.length > MAX_OUT_TEXT || (req.pdf && req.pdf.content.length > MAX_OUT_PDF_BYTES)) return { status: "refused", reason: "too_large" };
  if (config.enabled && (!deps.provider || !config.from || !config.domain)) return { status: "refused", reason: "not_configured" };

  const thread = await store.get<CaseThread>(keys.thread(req.case_id));
  if (!thread?.sender) return { status: "refused", reason: "no_thread" };
  const rcpt = await threadRecipients(thread, config.allowlist, config.operatorCc);
  if ("refused" in rcpt) return { status: "refused", reason: rcpt.refused };

  const recKey = keys.outbound(req.idempotency_key);
  const existing = await store.get<OutboundRecord>(recKey);
  if (existing && existing.case_id !== req.case_id) return { status: "refused", reason: "bad_request" };
  if (existing && existing.state !== "failed_retryable") {
    if (existing.state === "sending") return { status: "in_progress" };
    return { status: "already", record: existing };
  }

  if (!(await withinLimit(store, `out:case:${req.case_id}`, LIMITS.outboundCase.limit, LIMITS.outboundCase.windowMs, now.getTime())) ||
      !(await withinLimit(store, "out:global", LIMITS.outboundGlobal.limit, LIMITS.outboundGlobal.windowMs, now.getTime())) ||
      !(await withinLimit(store, "out:daily", LIMITS.outboundDaily.limit, LIMITS.outboundDaily.windowMs, now.getTime()))) {
    return { status: "refused", reason: "rate_limited" };
  }

  // Claim the send. setIfAbsent on a per-attempt key makes two concurrent clicks send once.
  const attempt = (existing?.attempts ?? 0) + 1;
  if (!(await store.setIfAbsent(`${recKey}:attempt:${attempt}`, iso))) return { status: "in_progress" };

  const message_id = existing?.message_id ?? newMessageId(config.domain || "sandbox.invalid");
  const record: OutboundRecord = { key: req.idempotency_key, case_id: req.case_id, state: "sending", attempts: attempt, message_id, updated_at: iso };
  await store.set(recKey, record);

  const emit = deps.emit ?? storeEmitter(store);
  const correlation_id = `corr_${req.case_id}`;

  if (!config.enabled) {
    const done: OutboundRecord = { ...record, state: "simulated", updated_at: iso };
    await store.set(recKey, done);
    await emit(emailEvent({ kind: "sent", label: "Tom's email reply was not sent: outbound email is off (sandbox send)", case_id: req.case_id, session_id: thread.session_id, correlation_id, simulated: true, ts: iso }));
    return { status: "simulated", record: done };
  }

  const attachments: OutboundAttachment[] | undefined = req.pdf
    ? [{ filename: req.pdf.filename.replace(/[^A-Za-z0-9._-]/g, "_").slice(0, 80) || "quote.pdf", content_type: "application/pdf", content: req.pdf.content }]
    : undefined;
  // The short code in the subject binds replies whose client drops In-Reply-To/References.
  const code = (await store.get<string>(keys.caseCode(req.case_id))) ?? (await codeForCase(store, req.case_id, thread.session_id).catch(() => null))?.code;
  const result = await (deps.provider as EmailProvider).send({
    from: config.fromName ? `${config.fromName} <${config.from}>` : config.from,
    to: rcpt.to,
    ...(rcpt.cc.length ? { cc: rcpt.cc } : {}),
    subject: replySubject(thread.subject, code),
    text: req.text,
    headers: threadHeaders(thread, message_id),
    attachments,
    idempotency_key: `${req.idempotency_key}:${attempt}`,
  });

  if (result.status === "accepted") {
    const done: OutboundRecord = { ...record, state: "sent", provider_id: result.provider_id, sent_at: iso, updated_at: iso };
    await store.set(recKey, done);
    await appendOutbound(store, req.case_id, message_id, iso);
    await emit(emailEvent({ kind: "sent", label: req.label ?? (attachments ? "Tom emailed the reviewed reply with the demo quote PDF" : "Tom emailed the reviewed reply"), case_id: req.case_id, session_id: thread.session_id, correlation_id, simulated: false, ts: iso }));
    return { status: "sent", record: done };
  }
  const failed: OutboundRecord = { ...record, state: result.status, reason: result.reason, updated_at: iso };
  await store.set(recKey, failed);
  await emit(emailEvent({ kind: "note", label: `Tom's email reply did not go out (${result.status})`, case_id: req.case_id, session_id: thread.session_id, correlation_id, simulated: false, ts: iso }));
  return { status: "failed", record: failed };
}
