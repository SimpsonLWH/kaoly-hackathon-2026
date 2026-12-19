// Svix webhook signature check (Resend signs webhooks with Svix). Production passes the official `svix` SDK verifier
// (see app/api/email/inbound/route.ts). This Web Crypto version follows the same documented scheme and serves tests and
// runtimes without the SDK: HMAC-SHA256 over "<svix-id>.<svix-timestamp>.<body>", key = base64 part of "whsec_...",
// header "svix-signature" = space-separated "v1,<base64>" entries, timestamp tolerance 5 minutes.
import { base64Bytes } from "../mime";

export type SvixVerifier = (body: string, headers: Record<string, string>) => Promise<unknown>;

export const TOLERANCE_S = 5 * 60;

function toB64(bytes: Uint8Array): string {
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s);
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function svixSign(secret: string, id: string, ts: string, body: string): Promise<string> {
  const keyBytes = base64Bytes(secret.startsWith("whsec_") ? secret.slice(6) : secret);
  const key = await crypto.subtle.importKey("raw", keyBytes as Uint8Array<ArrayBuffer>, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${id}.${ts}.${body}`));
  return `v1,${toB64(new Uint8Array(sig))}`;
}

/** Throws on any failure. Returns the parsed JSON body on success. */
export function webCryptoSvixVerifier(secret: string, nowS: () => number = () => Math.floor(Date.now() / 1000)): SvixVerifier {
  return async (body, headers) => {
    const id = headers["svix-id"];
    const ts = headers["svix-timestamp"];
    const sigs = headers["svix-signature"];
    if (!id || !ts || !sigs) throw new Error("missing_headers");
    const t = Number(ts);
    if (!Number.isFinite(t) || Math.abs(nowS() - t) > TOLERANCE_S) throw new Error("timestamp");
    const expected = await svixSign(secret, id, ts, body);
    const ok = sigs.split(" ").some((s) => timingSafeEqual(s.trim(), expected));
    if (!ok) throw new Error("signature");
    return JSON.parse(body);
  };
}
