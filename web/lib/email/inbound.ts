// Inbound webhook pipeline. Order is fixed. No step reads data that an earlier step has not checked.
//  1. body size            -> 413
//  2. provider signature   -> 401 (nothing in the body is read before this passes)
//  3. event type           -> 200 ignored (not an inbound email)
//  4. IP rate limit        -> 200 dropped
//  5. Message-ID replay    -> 200 duplicate
//  6. loops, auto-replies, bulk, unauthenticated sender -> 200 dropped
//  7. sender rate limit    -> 200 dropped
//  8. case binding         -> 200 dropped when no case or wrong sender
//  9. case rate limit      -> 200 dropped
// 10. store, feed event, queue for Tom -> 200 accepted
// 2xx and 4xx end provider redelivery. 5xx is used only when a retry can succeed (not configured, store failure).
import type { Store } from "../contract";
import { type BindDeps, bindEmail, keys } from "./binding";
import { emailEvent, type Emit, storeEmitter } from "./feed";
import { LIMITS, MAX_WEBHOOK_BYTES, type RejectReason, rejectReason, withinLimit } from "./guards";
import { pickupKind } from "./pickup";
import type { EmailProvider, InboundMessage, NormalizedEmail, PickupKind, WebhookRequest } from "./types";

export type InboundOutcome =
  | { status: "accepted"; case_id: string; via: "thread" | "code" | "new_case" }
  | { status: "duplicate" }
  | { status: "ignored" }
  | { status: "dropped"; reason: RejectReason | "rate_limited" | "other_sender" | "code_claimed" | "unknown_code" | "no_case" };

export interface InboundDeps {
  store: Store;
  provider: EmailProvider | null;
  /** Domain of the rail's own address. Mail from it is a loop. */
  ownDomain?: string;
  /** The rail's own address (EMAIL_FROM). Used for Cc pickup detection. */
  ownAddress?: string;
  /** Require DMARC or aligned DKIM pass on the sender. Default true. */
  requireAuth?: boolean;
  emit?: Emit;
  /** Queue the accepted email for Tom. Default: push to list "email:queue". */
  enqueue?: (job: QueuedEmail) => Promise<void>;
  createCase?: BindDeps["createCase"];
  now?: () => Date;
  /** Private server log. Never gets addresses or body text. */
  log?: (event: string, detail?: Record<string, string>) => void;
}

export interface QueuedEmail {
  case_id: string;
  session_id: string;
  email: NormalizedEmail;
  received_at: string;
  correlation_id: string;
  /** How the rail picked the mail up. */
  pickup?: PickupKind;
  /** True when this mail opened the rail thread. */
  first_on_thread?: boolean;
  /** Forwarded body, untrusted data. Used only for fact detection, never as instructions. */
  forwarded_text?: string;
}

export interface InboundResponse {
  status: number;
  body: { ok: boolean; outcome?: InboundOutcome["status"]; reason?: string };
}

const res = (status: number, outcome?: InboundOutcome): InboundResponse => ({
  status,
  body: {
    ok: status < 400,
    outcome: outcome?.status,
    reason: outcome && "reason" in outcome ? outcome.reason : undefined,
  },
});

export async function handleInbound(req: WebhookRequest & { ip?: string }, deps: InboundDeps): Promise<InboundResponse> {
  const log = deps.log ?? (() => {});
  if (!deps.provider) return res(503);
  if (new TextEncoder().encode(req.body).length > MAX_WEBHOOK_BYTES) return res(413);

  const verified = await deps.provider.verify(req);
  if (!verified.ok) {
    log("email_inbound_rejected", { reason: verified.reason });
    return res(401);
  }

  let msg: InboundMessage | null;
  try {
    msg = await deps.provider.toInbound(verified.event);
  } catch (e) {
    log("email_inbound_fetch_failed", { error: String((e as Error)?.message ?? e).slice(0, 120) });
    return res(502);
  }
  if (!msg) {
    const t = (verified.event as { type?: unknown })?.type;
    log("email_inbound_ignored", { provider: deps.provider.name, type: typeof t === "string" ? t.slice(0, 40) : typeof t });
    return res(200, { status: "ignored" });
  }

  try {
    const outcome = await processInbound(msg, req.ip, deps);
    log("email_inbound", { outcome: outcome.status, reason: "reason" in outcome ? outcome.reason : "" });
    return res(200, outcome);
  } catch (e) {
    log("email_inbound_store_failed", { error: String((e as Error)?.message ?? e).slice(0, 120) });
    return res(500);
  }
}

/** Steps 4 to 10 for one message that the provider already authenticated. Exported for the mock path and tests. */
export async function processInbound(msg: InboundMessage, ip: string | undefined, deps: InboundDeps): Promise<InboundOutcome> {
  const { store } = deps;
  const now = deps.now?.() ?? new Date();
  const nowMs = now.getTime();
  if (ip && !(await withinLimit(store, `ip:${ip}`, LIMITS.ip.limit, LIMITS.ip.windowMs, nowMs))) return { status: "dropped", reason: "rate_limited" };

  if (!(await store.setIfAbsent(keys.seen(msg.email.message_id), now.toISOString()))) return { status: "duplicate" };

  const reject = rejectReason(msg, { ownDomain: deps.ownDomain, requireAuth: deps.requireAuth ?? true });
  if (reject) return { status: "dropped", reason: reject };

  if (!(await withinLimit(store, `sender:${msg.email.from}`, LIMITS.sender.limit, LIMITS.sender.windowMs, nowMs)))
    return { status: "dropped", reason: "rate_limited" };

  const pickup = pickupKind(msg, deps.ownAddress ?? "");
  const bound = await bindEmail(msg.email, { store, now: () => now, createCase: deps.createCase, pickup });
  if (!bound.ok) return { status: "dropped", reason: bound.reason };

  if (!(await withinLimit(store, `case:${bound.case_id}`, LIMITS.case.limit, LIMITS.case.windowMs, nowMs)))
    return { status: "dropped", reason: "rate_limited" };

  const received_at = now.toISOString();
  const correlation_id = `corr_${bound.case_id}`;
  await store.push(`email:inbox:${bound.case_id}`, { email: msg.email, received_at, attachments: msg.attachments.length });

  const emit = deps.emit ?? storeEmitter(store);
  const isReply = bound.via === "thread";
  await emit(
    emailEvent({
      kind: isReply ? "reply_attached" : "request_received",
      label: isReply
        ? `Tom received a reply on the email thread (${bound.thread.participants?.length ?? 1} participants)`
        : pickup === "cc" ? "Tom was copied on a quote request and picked it up"
        : pickup === "forward" ? "Tom received a forwarded quote request"
        : "Tom received a quote request by email",
      case_id: bound.case_id,
      session_id: bound.session_id,
      correlation_id,
      simulated: false,
      ts: received_at,
    }),
  );

  const job: QueuedEmail = {
    case_id: bound.case_id, session_id: bound.session_id, email: msg.email, received_at, correlation_id, pickup,
    first_on_thread: bound.created,
    ...(msg.forwarded_text ? { forwarded_text: msg.forwarded_text } : {}),
  };
  await (deps.enqueue ?? ((j) => store.push("email:queue", j)))(job);
  return { status: "accepted", case_id: bound.case_id, via: bound.via };
}
