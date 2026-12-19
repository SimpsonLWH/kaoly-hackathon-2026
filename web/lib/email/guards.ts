// Inbound guards: size, auto-replies, loops, sender authentication, rate limits.
import type { Store } from "../contract";
import type { InboundMessage } from "./types";

export const MAX_WEBHOOK_BYTES = 256 * 1024;
export const MAX_MESSAGE_BYTES = 10 * 1024 * 1024;
/** Header that every outbound message from this rail carries. An inbound copy of it is a loop. */
export const LOOP_HEADER = "x-kaoly-rail";

export type RejectReason =
  | "auto_reply"
  | "bulk"
  | "loop"
  | "null_sender"
  | "system_sender"
  | "too_large"
  | "unauthenticated";

const SYSTEM_LOCAL = /^(mailer-daemon|postmaster|no-?reply|do-?not-?reply|bounce[s]?|notifications?)([+.-].*)?$/i;
const AUTO_SUBJECT = /^(auto(matic)?[ -]?reply|autoreply|out of (the )?office|absence|r[ée]ponse automatique|undeliverable|delivery status notification|mail delivery failed)\b/i;

/** Reasons to drop a message before Tom reads it. Returns null when the message passes. */
export function rejectReason(msg: InboundMessage, opts: { ownDomain?: string; requireAuth?: boolean } = {}): RejectReason | null {
  const h = msg.headers;
  if ((msg.size_bytes ?? 0) > MAX_MESSAGE_BYTES) return "too_large";
  if (h[LOOP_HEADER] !== undefined) return "loop";
  const own = opts.ownDomain?.toLowerCase();
  if (own && (msg.email.from.endsWith(`@${own}`) || msg.email.from.endsWith(`.${own}`))) return "loop";
  const returnPath = h["return-path"];
  if (returnPath !== undefined && returnPath.replace(/\s/g, "") === "<>") return "null_sender";
  const local = msg.email.from.split("@")[0] ?? "";
  if (SYSTEM_LOCAL.test(local)) return "system_sender";
  const autoSubmitted = h["auto-submitted"]?.toLowerCase();
  if (autoSubmitted !== undefined && autoSubmitted !== "no") return "auto_reply";
  if (h["x-autoreply"] !== undefined || h["x-autorespond"] !== undefined || h["x-auto-response-suppress"]?.match(/all|oof|autoreply/i))
    return "auto_reply";
  if (AUTO_SUBJECT.test(msg.email.subject)) return "auto_reply";
  const precedence = h.precedence?.toLowerCase();
  if (precedence === "bulk" || precedence === "junk" || precedence === "list" || precedence === "auto_reply") return "bulk";
  if (h["list-id"] !== undefined || h["list-unsubscribe"] !== undefined) return "bulk";
  if (opts.requireAuth && !senderAuthenticated(msg)) return "unauthenticated";
  return null;
}

/** The sender is authenticated when DMARC passes, or DKIM passes and DMARC is not a fail. */
export function senderAuthenticated(msg: InboundMessage): boolean {
  const a = msg.auth;
  if (a.dmarc === "pass") return true;
  return a.dkim === "pass" && a.dmarc !== "fail";
}

/** Fixed-window rate limit. Returns true when the call is within the limit. */
export async function withinLimit(store: Store, key: string, limit: number, windowMs: number, now = Date.now()): Promise<boolean> {
  const bucket = Math.floor(now / windowMs);
  const count = await store.incrBy(`email:rl:${key}:${bucket}`, 1);
  return count <= limit;
}

export const LIMITS = {
  /** Per sender address: 10 inbound messages per 10 minutes. */
  sender: { limit: 10, windowMs: 10 * 60_000 },
  /** Per source IP of the webhook call (provider IPs share this): 120 per minute. */
  ip: { limit: 120, windowMs: 60_000 },
  /** Per case: 20 inbound messages per hour. */
  case: { limit: 20, windowMs: 60 * 60_000 },
  /** Outbound per case: 10 sends per hour. */
  outboundCase: { limit: 10, windowMs: 60 * 60_000 },
  /** Outbound global: 60 sends per hour. */
  outboundGlobal: { limit: 60, windowMs: 60 * 60_000 },
  /** Outbound global daily cap: 200 sends per day. */
  outboundDaily: { limit: 200, windowMs: 24 * 60 * 60_000 },
} as const;
