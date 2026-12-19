// Mock provider for tests and for mock mode. Inbound events are raw RFC 5322 messages signed with HMAC (Svix scheme),
// so the same verify path runs. Outbound messages are kept in memory. Nothing leaves the process.
import { normalizeRaw } from "../normalize";
import type { EmailProvider, InboundMessage, OutboundMessage, SendResult, VerifyResult, WebhookRequest } from "../types";
import { svixSign, webCryptoSvixVerifier } from "./svixVerify";

export interface MockProvider extends EmailProvider {
  sent: OutboundMessage[];
  /** Force the next send results, in order. */
  nextResults: SendResult[];
}

export function mockProvider(secret: string, nowS?: () => number): MockProvider {
  const verifier = webCryptoSvixVerifier(secret, nowS);
  const p: MockProvider = {
    name: "mock",
    sent: [],
    nextResults: [],
    async verify(req: WebhookRequest): Promise<VerifyResult> {
      try {
        return { ok: true, event: await verifier(req.body, req.headers) };
      } catch (e) {
        return { ok: false, reason: (e as Error).message };
      }
    },
    async toInbound(event: unknown): Promise<InboundMessage | null> {
      const ev = event as { type?: string; raw?: string };
      if (ev?.type !== "email.received" || typeof ev.raw !== "string") return null;
      return normalizeRaw(ev.raw, "mock");
    },
    async send(msg: OutboundMessage): Promise<SendResult> {
      const forced = p.nextResults.shift();
      if (forced) {
        if (forced.status === "accepted" || forced.status === "unknown") p.sent.push(msg);
        return forced;
      }
      p.sent.push(msg);
      return { status: "accepted", provider_id: `mock_${p.sent.length}` };
    },
  };
  return p;
}

/** Build a signed mock webhook request for a raw message. */
export async function signedMockRequest(secret: string, raw: string, opts: { id?: string; ts?: number } = {}): Promise<WebhookRequest> {
  const body = JSON.stringify({ type: "email.received", raw });
  const id = opts.id ?? `msg_${crypto.randomUUID()}`;
  const ts = String(opts.ts ?? Math.floor(Date.now() / 1000));
  return { body, headers: { "svix-id": id, "svix-timestamp": ts, "svix-signature": await svixSign(secret, id, ts, body) } };
}
