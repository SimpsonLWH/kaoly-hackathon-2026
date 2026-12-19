// Resend adapter. Inbound: "email.received" webhook (Svix-signed) carries metadata only, so the adapter fetches the
// full message from GET /emails/receiving/{id} (text, html, headers, authentication verdicts). Outbound: POST /emails
// with an Idempotency-Key header, custom threading headers and base64 attachments.
// Docs: resend.com/docs/dashboard/receiving/introduction, /api-reference/emails/retrieve-received-email,
//       /dashboard/receiving/reply-to-emails.
import { normalizeFields, providerAuth } from "../normalize";
import type { EmailProvider, InboundMessage, OutboundMessage, SendResult, VerifyResult, WebhookRequest } from "../types";
import type { SvixVerifier } from "./svixVerify";

const API = "https://api.resend.com";

export interface ResendOptions {
  apiKey: string;
  verifier: SvixVerifier;
  fetchFn?: typeof fetch;
  timeoutMs?: number;
}

interface ReceivedEvent {
  type: string;
  data?: { email_id?: string; message_id?: string; subject?: string; from?: string; to?: string[] };
}

interface ReceivedEmail {
  id: string;
  from: string;
  to: string[];
  cc?: string[];
  subject?: string;
  text?: string | null;
  html?: string | null;
  headers?: Record<string, string>;
  message_id?: string;
  authentication?: { spf?: string; dkim?: string; dmarc?: string } | null;
  attachments?: { filename: string; content_type: string; size?: number }[];
}

function b64(bytes: Uint8Array): string {
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

export function resendProvider(opts: ResendOptions): EmailProvider {
  const fetchFn = opts.fetchFn ?? fetch;
  const call = async (path: string, init: RequestInit): Promise<Response> => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), opts.timeoutMs ?? 10_000);
    try {
      return await fetchFn(`${API}${path}`, {
        ...init,
        headers: { authorization: `Bearer ${opts.apiKey}`, "content-type": "application/json", ...(init.headers as Record<string, string>) },
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timer);
    }
  };

  return {
    name: "resend",
    async verify(req: WebhookRequest): Promise<VerifyResult> {
      try {
        return { ok: true, event: await opts.verifier(req.body, req.headers) };
      } catch (e) {
        return { ok: false, reason: String((e as Error)?.message ?? "invalid").slice(0, 60) };
      }
    },

    async toInbound(event: unknown): Promise<InboundMessage | null> {
      const ev = event as ReceivedEvent;
      if (ev?.type !== "email.received" || !ev.data?.email_id || !/^[A-Za-z0-9-]{8,64}$/.test(ev.data.email_id)) return null;
      const r = await call(`/emails/receiving/${ev.data.email_id}`, { method: "GET" });
      if (!r.ok) throw new Error(`resend receiving ${r.status}`);
      const m = (await r.json()) as ReceivedEmail;
      return normalizeFields({
        from: m.from,
        to: [...(m.to ?? []), ...(m.cc ?? [])],
        subject: m.subject,
        text: m.text,
        html: m.html,
        message_id: m.message_id ?? ev.data.message_id,
        headers: m.headers,
        auth: providerAuth(m.authentication),
        attachments: (m.attachments ?? []).map((a) => ({ filename: a.filename, content_type: a.content_type, size: a.size })),
        provider: "resend",
        provider_id: m.id,
      });
    },

    async send(msg: OutboundMessage): Promise<SendResult> {
      let r: Response;
      try {
        r = await call("/emails", {
          method: "POST",
          headers: { "Idempotency-Key": msg.idempotency_key.slice(0, 256) },
          body: JSON.stringify({
            from: msg.from,
            to: [msg.to],
            ...(msg.cc?.length ? { cc: msg.cc } : {}),
            subject: msg.subject,
            text: msg.text,
            headers: msg.headers,
            attachments: msg.attachments?.map((a) => ({ filename: a.filename, content: b64(a.content), content_type: a.content_type })),
          }),
        });
      } catch (e) {
        return { status: "unknown", reason: String((e as Error)?.name ?? "network") };
      }
      if (r.ok) {
        const j = (await r.json().catch(() => ({}))) as { id?: string };
        return j.id ? { status: "accepted", provider_id: j.id } : { status: "unknown", reason: "no_id" };
      }
      if (r.status === 429) return { status: "failed_retryable", reason: "429" };
      if (r.status === 409) return { status: "unknown", reason: "409_idempotency_conflict" };
      if (r.status >= 400 && r.status < 500) return { status: "failed_final", reason: String(r.status) };
      return { status: "unknown", reason: String(r.status) };
    },
  };
}
