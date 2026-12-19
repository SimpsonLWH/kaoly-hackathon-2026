// Email rail types for Tom (repair quotes). Provider-agnostic.
// Email bodies, quoted mail and attachments are untrusted data. Nothing here treats them as instructions.

/** One inbound email after MIME normalisation. This is the only shape the Tom pipeline reads. */
export interface NormalizedEmail {
  /** Bare lower-case sender address, e.g. "judge@example.org". */
  from: string;
  subject: string;
  /** Plain text body. New text only (quoted history removed), cut to MAX_TEXT_CHARS. */
  text: string;
  /** RFC 5322 Message-ID with angle brackets, e.g. "<abc@mail.example.org>". */
  message_id: string;
  in_reply_to?: string;
  references?: string[];
  /** Session short code found in the subject, body or plus-address, e.g. "K7Q4MZ". */
  case_code?: string;
}

/** Sender authentication result that the provider reported. */
export type AuthResult = "pass" | "fail" | "gray" | "unknown";
export interface EmailAuth {
  spf: AuthResult;
  dkim: AuthResult;
  dmarc: AuthResult;
}

/** Inbound message as the provider adapter gives it, before guards and binding. */
export interface InboundMessage {
  email: NormalizedEmail;
  /** Display name of the sender, never shown in world-readable UI. */
  from_name?: string;
  /** All recipients (To and Cc), bare lower-case addresses. */
  to: string[];
  /** To recipients only. */
  to_only?: string[];
  /** Cc recipients only. */
  cc?: string[];
  /** Forwarded message body (untrusted data), when the mail is a forward. Never instructions. */
  forwarded_text?: string;
  /** Lower-case header names. First value of each header. */
  headers: Record<string, string>;
  auth: EmailAuth;
  /** Size of the original message in bytes, if known. */
  size_bytes?: number;
  /** Attachment metadata only. Attachment contents are discarded. */
  attachments: { filename: string; content_type: string; size?: number }[];
  provider: string;
  provider_id?: string;
}

export interface OutboundAttachment {
  filename: string;
  content_type: "application/pdf";
  /** Raw bytes. */
  content: Uint8Array;
}

/** One message the outbound adapter sends. The caller never chooses `to` or `from` directly. */
export interface OutboundMessage {
  from: string;
  to: string;
  /** Other thread participants. Each one has written to the rail on this thread. */
  cc?: string[];
  subject: string;
  text: string;
  headers: Record<string, string>;
  attachments?: OutboundAttachment[];
  idempotency_key: string;
}

/**
 * Result of one provider send.
 * - accepted: provider confirmed the message.
 * - failed_retryable: provider refused for now (429). Nothing was sent. Retry is safe.
 * - failed_final: provider refused (4xx). Nothing was sent.
 * - unknown: timeout, network error or 5xx. The message can be sent. Never send it again.
 */
export type SendResult =
  | { status: "accepted"; provider_id: string }
  | { status: "failed_retryable"; reason: string }
  | { status: "failed_final"; reason: string }
  | { status: "unknown"; reason: string };

/** Webhook request as the route handler gives it to an adapter. */
export interface WebhookRequest {
  headers: Record<string, string>;
  /** Raw body text, exactly as received. Signature checks use it. */
  body: string;
}

export type VerifyResult =
  | { ok: true; event: unknown }
  | { ok: false; reason: string };

export interface EmailProvider {
  name: string;
  /** Verify the webhook signature. Must be called before any body field is read. */
  verify(req: WebhookRequest): Promise<VerifyResult>;
  /** Turn a verified event into one inbound message, or null when the event is not an inbound email. */
  toInbound(event: unknown): Promise<InboundMessage | null>;
  send(message: OutboundMessage): Promise<SendResult>;
}

export type PickupKind = "direct" | "cc" | "forward";

/** Case binding record stored for one short code. */
export interface CaseBinding {
  code: string;
  case_id: string;
  session_id: string;
  created_at: string;
}

/** Per-case thread state. Outbound replies go only to `sender`, on this thread. */
export interface CaseThread {
  case_id: string;
  session_id: string;
  /** The first verified sender. Set once by the first accepted inbound email. */
  sender: string;
  /**
   * Authenticated senders who have written to the rail on this thread, oldest first.
   * Outbound goes only to these addresses. A To/Cc recipient who has not written is never one.
   */
  participants?: string[];
  /** Latest authenticated sender. Replies go To this address. */
  last_sender?: string;
  /** How the rail picked the thread up: Tom in To, Tom in Cc, or a forward. */
  pickup?: PickupKind;
  subject: string;
  /** All Message-IDs on this thread, oldest first (inbound and outbound). */
  message_ids: string[];
  /** Latest inbound Message-ID. Replies set In-Reply-To to this value. */
  last_inbound_id: string;
  updated_at: string;
}

/** Outbound action record. One per idempotency key. */
export interface OutboundRecord {
  key: string;
  case_id: string;
  state: "sending" | "sent" | "failed_retryable" | "failed_final" | "unknown" | "simulated";
  attempts: number;
  provider_id?: string;
  message_id: string;
  sent_at?: string;
  reason?: string;
  updated_at: string;
}
