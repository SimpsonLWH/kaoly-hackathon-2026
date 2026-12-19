// Cloudflare adapter. The Worker in ../worker/worker.js does the provider work:
// Inbound:  Email Routing -> Worker -> POST { type: "email.received", raw, cf_auth } signed with the Svix scheme.
//           Auth verdicts come from `cf_auth` (Cloudflare's own result, signed by the Worker), never from headers the
//           sender could write into the raw message.
// Outbound: POST <worker>/send with a bearer token. The Worker sends through the Cloudflare Email Sending binding and
//           enforces its own recipient allow-list. Cloudflare sets Message-ID itself, so ours is not sent.
import { normalizeRaw, parseAuthResults } from "../normalize";
import type { EmailProvider, InboundMessage, OutboundMessage, SendResult, VerifyResult, WebhookRequest } from "../types";
import { parseAddress } from "../normalize";
import type { SvixVerifier } from "./svixVerify";

export interface CloudflareOptions {
  verifier: SvixVerifier;
  sendUrl: string;
  sendToken: string;
  fetchFn?: typeof fetch;
  timeoutMs?: number;
}

function b64(bytes: Uint8Array): string {
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

export function cloudflareProvider(opts: CloudflareOptions): EmailProvider {
  const fetchFn = opts.fetchFn ?? fetch;
  return {
    name: "cloudflare",
    async verify(req: WebhookRequest): Promise<VerifyResult> {
      try {
        return { ok: true, event: await opts.verifier(req.body, req.headers) };
      } catch (e) {
        return { ok: false, reason: String((e as Error)?.message ?? "invalid").slice(0, 60) };
      }
    },

    async toInbound(event: unknown): Promise<InboundMessage | null> {
      const ev = event as { type?: string; raw?: string; cf_auth?: string };
      if (ev?.type !== "email.received" || typeof ev.raw !== "string") return null;
      const msg = normalizeRaw(ev.raw, "cloudflare");
      if (!msg) return null;
      return { ...msg, auth: parseAuthResults(ev.cf_auth ? [ev.cf_auth] : []) };
    },

    async send(msg: OutboundMessage): Promise<SendResult> {
      const parsed = parseAddress(msg.from);
      const headers = Object.fromEntries(Object.entries(msg.headers).filter(([k]) => k.toLowerCase() !== "message-id"));
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), opts.timeoutMs ?? 15_000);
      let r: Response;
      try {
        r = await fetchFn(opts.sendUrl, {
          method: "POST",
          headers: { authorization: `Bearer ${opts.sendToken}`, "content-type": "application/json" },
          body: JSON.stringify({
            from: parsed?.address ?? msg.from,
            from_name: parsed?.name,
            to: msg.to,
            cc: msg.cc ?? [],
            subject: msg.subject,
            text: msg.text,
            headers,
            attachments: msg.attachments?.map((a) => ({ filename: a.filename, content_b64: b64(a.content) })),
          }),
          signal: controller.signal,
        });
      } catch (e) {
        return { status: "unknown", reason: String((e as Error)?.name ?? "network") };
      } finally {
        clearTimeout(timer);
      }
      const j = (await r.json().catch(() => ({}))) as { id?: string; reason?: string };
      if (r.ok) return j.id ? { status: "accepted", provider_id: j.id } : { status: "unknown", reason: "no_id" };
      if (r.status === 429) return { status: "failed_retryable", reason: "429" };
      if (r.status >= 400 && r.status < 500) return { status: "failed_final", reason: `${r.status}:${j.reason ?? ""}`.slice(0, 80) };
      return { status: "unknown", reason: String(r.status) };
    },
  };
}
