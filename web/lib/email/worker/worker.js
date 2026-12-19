// Cloudflare Worker "brevane-email" for tom@brevane.pemblo.com. Deploy: cd web/lib/email/worker && npx wrangler deploy
// Inbound:  Email Routing rule -> email() -> raw RFC 5322 message, Svix-signed (WEBHOOK_SECRET), POST to WEBHOOK_URL.
//           The worker adds "X-Kaoly-CF-Auth" with Cloudflare's own SPF/DKIM/DMARC verdict, read from the top
//           Authentication-Results/ARC header that Cloudflare prepends. Sender-written copies sit below it.
// Outbound: POST /send (Bearer SEND_TOKEN) -> send_email binding (Cloudflare Email Sending).
//           Recipient must be in ALLOWED_TO, sender must be on SEND_DOMAIN. Free plan delivers to verified addresses only.
// Logs never contain addresses or body text.

const MAX_RAW = 240 * 1024;
const PASS_HEADERS = /^(in-reply-to|references|auto-submitted|x-[a-z0-9-]+)$/i;

function b64(bytes) {
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

function b64Bytes(s) {
  const bin = atob(s);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function svixSign(secret, id, ts, body) {
  const key = await crypto.subtle.importKey("raw", b64Bytes(secret.replace(/^whsec_/, "")), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${id}.${ts}.${body}`));
  return `v1,${b64(new Uint8Array(sig))}`;
}

function eq(a, b) {
  if (typeof a !== "string" || a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

/** Cloudflare's verdict: the first (top-most) Authentication-Results or ARC-Authentication-Results header. */
function cfAuth(headers) {
  const v = headers.get("authentication-results") || headers.get("arc-authentication-results") || "";
  // Headers.get joins repeats with ", "; the first entry is the one Cloudflare added.
  const first = v.split(/,\s*(?=[a-z0-9.-]+;|i=\d)/i)[0] || "";
  const pick = (k) => (new RegExp(`\\b${k}=([a-z]+)`, "i").exec(first) || [])[1] || "none";
  return `spf=${pick("spf")}; dkim=${pick("dkim")}; dmarc=${pick("dmarc")}`;
}

/**
 * Operator test sender (Bearer SEND_TOKEN). Sends AS a test mailbox on TEST_SEND_DOMAIN (e.g. client.pemblo.com) to
 * team-owned addresses only (TEST_ALLOWED_TO), so the end-to-end flow can be proven without outside addresses.
 */
async function testSend(request, env) {
  const auth = request.headers.get("authorization") || "";
  if (!env.SEND_TOKEN || !env.TEST_SEND_DOMAIN || !eq(auth.replace(/^Bearer /, ""), env.SEND_TOKEN)) return json({ ok: false }, 401);
  let m;
  try { m = await request.json(); } catch { return json({ ok: false, reason: "bad_json" }, 400); }
  const allowed = (env.TEST_ALLOWED_TO || "").toLowerCase().split(",").map((s) => s.trim()).filter(Boolean);
  const from = String(m.from || "").trim().toLowerCase();
  const to = String(m.to || "").trim().toLowerCase();
  const cc = (Array.isArray(m.cc) ? m.cc : []).map((a) => String(a).trim().toLowerCase()).filter(Boolean).slice(0, 5);
  if (!from.endsWith(`@${env.TEST_SEND_DOMAIN}`)) return json({ ok: false, reason: "sender_not_allowed" }, 403);
  if (![to, ...cc].every((a) => allowed.includes(a))) return json({ ok: false, reason: "recipient_not_allowed" }, 403);
  const headers = {};
  for (const [k, v] of Object.entries(m.headers || {})) if (/^(in-reply-to|references)$/i.test(k)) headers[k] = String(v).replace(/[\r\n]+/g, " ");
  try {
    const res = await env.EMAIL.send({ from: { email: from, name: String(m.from_name || "Test client").slice(0, 80) }, to, ...(cc.length ? { cc } : {}), subject: String(m.subject || "").slice(0, 200), text: String(m.text || ""), headers });
    console.log(JSON.stringify({ event: "test_sent", id: res.messageId }));
    return json({ ok: true, id: res.messageId });
  } catch (e) {
    return json({ ok: false, reason: e && e.code ? String(e.code) : "error", message: String(e && e.message).slice(0, 160) }, 422);
  }
}

const json = (obj, status = 200) => new Response(JSON.stringify(obj), { status, headers: { "content-type": "application/json" } });

export default {
  async email(message, env) {
    if (message.rawSize > MAX_RAW) {
      message.setReject("Message too large");
      return;
    }
    const auth = cfAuth(message.headers);
    const bytes = new Uint8Array(await new Response(message.raw).arrayBuffer());
    let raw = "";
    for (let i = 0; i < bytes.length; i += 0x8000) raw += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    const body = JSON.stringify({ type: "email.received", raw, cf_auth: auth });
    const id = `cf_${crypto.randomUUID()}`;
    const ts = String(Math.floor(Date.now() / 1000));
    const sig = await svixSign(env.WEBHOOK_SECRET, id, ts, body);
    let status = 0;
    try {
      const r = await fetch(env.WEBHOOK_URL, {
        method: "POST",
        headers: { "content-type": "application/json", "svix-id": id, "svix-timestamp": ts, "svix-signature": sig },
        body,
      });
      status = r.status;
      const out = await r.text();
      console.log(JSON.stringify({ event: "inbound_forwarded", status, size: bytes.length, auth, reply: out.slice(0, 200) }));
    } catch (e) {
      console.log(JSON.stringify({ event: "inbound_forward_failed", error: String(e).slice(0, 120) }));
    }
  },

  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/test-send" && request.method === "POST") return testSend(request, env);
    if (url.pathname !== "/send" || request.method !== "POST") return json({ ok: false }, 404);
    const auth = request.headers.get("authorization") || "";
    if (!env.SEND_TOKEN || !eq(auth.replace(/^Bearer /, ""), env.SEND_TOKEN)) return json({ ok: false }, 401);
    let m;
    try {
      m = await request.json();
    } catch {
      return json({ ok: false, reason: "bad_json" }, 400);
    }
    const allowed = (env.ALLOWED_TO || "").toLowerCase().split(",").map((s) => s.trim()).filter(Boolean);
    const to = String(m.to || "").trim().toLowerCase();
    const from = String(m.from || "").trim().toLowerCase();
    const cc = (Array.isArray(m.cc) ? m.cc : []).map((a) => String(a).trim().toLowerCase()).filter(Boolean).slice(0, 5);
    if (!allowed.includes(to) || cc.some((a) => !allowed.includes(a))) return json({ ok: false, reason: "recipient_not_allowed" }, 403);
    if (!from.endsWith(`@${env.SEND_DOMAIN}`)) return json({ ok: false, reason: "sender_not_allowed" }, 403);
    const headers = {};
    for (const [k, v] of Object.entries(m.headers || {})) if (PASS_HEADERS.test(k)) headers[k] = String(v).replace(/[\r\n]+/g, " ");
    try {
      const res = await env.EMAIL.send({
        from: m.from_name ? { email: from, name: String(m.from_name).slice(0, 80) } : from,
        to,
        ...(cc.length ? { cc } : {}),
        subject: String(m.subject || "").slice(0, 200),
        text: String(m.text || ""),
        headers,
        attachments: (m.attachments || []).slice(0, 3).map((a) => ({
          content: String(a.content_b64),
          filename: String(a.filename).slice(0, 80),
          type: "application/pdf",
          disposition: "attachment",
        })),
      });
      console.log(JSON.stringify({ event: "sent", id: res.messageId }));
      return json({ ok: true, id: res.messageId });
    } catch (e) {
      const code = e && e.code ? String(e.code) : "error";
      console.log(JSON.stringify({ event: "send_failed", code, error: String(e && e.message).slice(0, 160) }));
      const retry = /RATE|LIMIT/i.test(code);
      return json({ ok: false, reason: code, message: String(e && e.message).slice(0, 160) }, retry ? 429 : 422);
    }
  },
};
