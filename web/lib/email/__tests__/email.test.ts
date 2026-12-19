import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import type { FeedEvent, Store } from "../../contract";
import { codeForCase, keys } from "../binding";
import { isDataAddress } from "../blocklist";
import { handleInbound, type InboundDeps } from "../inbound";
import { memoryStore } from "../memoryStore";
import { decodeWords, parseMime } from "../mime";
import { extractCaseCode, normalizeRaw, stripQuoted } from "../normalize";
import { sendReply, type OutboundDeps } from "../outbound";
import { buildDemoQuotePdf, formatEur, PDF_BANNER } from "../pdf";
import { mockProvider, signedMockRequest } from "../providers/mock";
import { resendProvider } from "../providers/resend";
import { webCryptoSvixVerifier, svixSign } from "../providers/svixVerify";
import type { CaseThread } from "../types";

const SECRET = `whsec_${Buffer.from("test-secret-for-mock-provider-32b").toString("base64")}`;
const fx = (name: string) => readFileSync(join(__dirname, "fixtures", name), "utf8");
const NOW = new Date("2026-12-19T12:00:00Z");

/** Bind code K7Q4MZ to case_a by forcing the random bytes. */
async function seedCode(store: Store, code: string, caseId: string, sessionId: string) {
  const alphabet = "23456789ABCDEFGHJKMNPQRSTVWXYZ";
  const bytes = new Uint8Array([...code].map((c) => alphabet.indexOf(c)));
  return codeForCase(store, caseId, sessionId, { rand: () => bytes, now: () => NOW });
}

describe("mime + normalize", () => {
  it("parses a multipart French mail, decodes words, drops quoted text and keeps attachment metadata only", () => {
    const m = normalizeRaw(fx("multipart-fr.eml"));
    expect(m).not.toBeNull();
    expect(m!.email.from).toBe("renee@example.org");
    expect(m!.from_name).toBe("Renée Test");
    expect(m!.email.subject).toBe("Devis pour le four à pain");
    expect(m!.email.text).toBe("Le four à pain ne chauffe plus. Merci de nous envoyer un devis.");
    expect(m!.email.case_code).toBe("H3P9XA"); // from plus-address
    expect(m!.attachments).toEqual([{ filename: "plaque.pdf", content_type: "application/pdf", size: 15 }]);
    expect(m!.auth.dmarc).toBe("pass");
  });

  it("reads html when there is no text part", () => {
    const raw = 'From: a@example.org\r\nMessage-ID: <h@x.org>\r\nContent-Type: text/html; charset=utf-8\r\n\r\n<p>Hi<br>there</p><script>x()</script>';
    expect(normalizeRaw(raw)!.email.text).toBe("Hi\nthere");
  });

  it("returns null without a sender or Message-ID", () => {
    expect(normalizeRaw("Subject: x\r\n\r\nbody")).toBeNull();
  });

  it("decodes encoded words and finds codes", () => {
    expect(decodeWords("=?ISO-8859-1?Q?caf=E9?= ok")).toBe("café ok");
    expect(extractCaseCode({ subject: "Re: Quote [kao-k7q4mz]" })).toBe("K7Q4MZ");
    expect(extractCaseCode({ subject: "KAO-K7Q4M0" })).toBeUndefined(); // 0 not in alphabet
    expect(stripQuoted("New text\n\nOn Fri, Tom wrote:\n> old")).toBe("New text");
  });

  it("parses headers of a multipart message", () => {
    const p = parseMime(fx("multipart-fr.eml"));
    expect(p.headers.get("message-id")).toBe("<mp-2@mail.example.org>");
    expect(p.html).toContain("four à pain");
  });
});

describe("svix verification", () => {
  it("accepts a valid signature and rejects tampering and stale timestamps", async () => {
    const now = 1_800_000_000;
    const v = webCryptoSvixVerifier(SECRET, () => now);
    const body = '{"type":"email.received"}';
    const sig = await svixSign(SECRET, "msg_1", String(now), body);
    await expect(v(body, { "svix-id": "msg_1", "svix-timestamp": String(now), "svix-signature": `v1,bad ${sig}` })).resolves.toEqual({ type: "email.received" });
    await expect(v(`${body} `, { "svix-id": "msg_1", "svix-timestamp": String(now), "svix-signature": sig })).rejects.toThrow("signature");
    await expect(v(body, { "svix-id": "msg_1", "svix-timestamp": String(now - 600), "svix-signature": sig })).rejects.toThrow("timestamp");
    await expect(v(body, {})).rejects.toThrow("missing_headers");
  });
});

describe("inbound webhook", () => {
  let store: ReturnType<typeof memoryStore>;
  let feed: FeedEvent[];
  let deps: InboundDeps;
  beforeEach(async () => {
    store = memoryStore();
    feed = [];
    deps = { store, provider: mockProvider(SECRET), ownDomain: "rail.example.net", emit: async (e) => void feed.push(e), now: () => NOW };
    await seedCode(store, "K7Q4MZ", "case_a", "sess_a");
  });

  it("accepts an authenticated request with a code, binds the case, emits a live feed event and queues it", async () => {
    const r = await handleInbound(await signedMockRequest(SECRET, fx("request-code.eml")), deps);
    expect(r).toEqual({ status: 200, body: { ok: true, outcome: "accepted", reason: undefined } });
    const thread = await store.get<CaseThread>(keys.thread("case_a"));
    expect(thread?.sender).toBe("judge@example.org");
    expect(thread?.last_inbound_id).toBe("<req-1@mail.example.org>");
    expect(feed).toHaveLength(1);
    expect(feed[0]).toMatchObject({ kind: "request_received", simulated: false, mode: "live_email", session_id: "sess_a", ref: { case_id: "case_a" } });
    expect(feed[0].label).not.toContain("@");
    const queue = await store.range<{ case_id: string }>("email:queue", 0, -1);
    expect(queue.map((q) => q.case_id)).toEqual(["case_a"]);
  });

  it("is idempotent on Message-ID", async () => {
    await handleInbound(await signedMockRequest(SECRET, fx("request-code.eml")), deps);
    const r2 = await handleInbound(await signedMockRequest(SECRET, fx("request-code.eml")), deps);
    expect(r2.body.outcome).toBe("duplicate");
    expect(feed).toHaveLength(1);
  });

  it("rejects a bad signature with 401 and reads nothing", async () => {
    const req = await signedMockRequest(SECRET, fx("request-code.eml"));
    req.headers["svix-signature"] = "v1,AAAA";
    expect((await handleInbound(req, deps)).status).toBe(401);
    expect(feed).toHaveLength(0);
  });

  it("returns 413 for an oversized body and 503 when no provider is configured", async () => {
    const big = await signedMockRequest(SECRET, `From: a@example.org\r\nMessage-ID: <b@x.org>\r\n\r\n${"x".repeat(300_000)}`);
    expect((await handleInbound(big, deps)).status).toBe(413);
    expect((await handleInbound(big, { ...deps, provider: null })).status).toBe(503);
  });

  it.each([
    ["auto-reply.eml", "auto_reply"],
    ["bulk.eml", "bulk"],
    ["unauthenticated.eml", "unauthenticated"],
  ])("drops %s as %s", async (file, reason) => {
    const r = await handleInbound(await signedMockRequest(SECRET, fx(file)), deps);
    expect(r.body).toMatchObject({ outcome: "dropped", reason });
    expect(feed).toHaveLength(0);
  });

  it("drops loops: own domain and own rail header", async () => {
    const own = fx("request-code.eml").replace(/judge@example.org/g, "tom@rail.example.net").replace("req-1", "own-1");
    expect((await handleInbound(await signedMockRequest(SECRET, own), deps)).body.reason).toBe("loop");
    const echoed = fx("request-code.eml").replace("Message-ID: <req-1", "X-Kaoly-Rail: 1\r\nMessage-ID: <echo-1");
    expect((await handleInbound(await signedMockRequest(SECRET, echoed), deps)).body.reason).toBe("loop");
  });

  it("drops unknown codes and mail without a code unless new cases are allowed", async () => {
    const unknown = fx("request-code.eml").replace("K7Q4MZ", "ZZZZZZ").replace("req-1", "u-1");
    expect((await handleInbound(await signedMockRequest(SECRET, unknown), deps)).body.reason).toBe("unknown_code");
    const nocode = fx("request-code.eml").replace(" [KAO-K7Q4MZ]", "").replace("req-1", "n-1");
    expect((await handleInbound(await signedMockRequest(SECRET, nocode), deps)).body.reason).toBe("no_case");
    const nocode2 = nocode.replace("n-1", "n-2");
    const r = await handleInbound(await signedMockRequest(SECRET, nocode2), { ...deps, createCase: async () => ({ case_id: "case_new", session_id: "sess_new" }) });
    expect(r.body.outcome).toBe("accepted");
  });

  it("keeps the first sender and adds each authenticated sender on the thread as a participant", async () => {
    await handleInbound(await signedMockRequest(SECRET, fx("request-code.eml")), deps);
    const other = fx("request-code.eml").replace(/judge@example.org/g, "other@example.org").replace("req-1", "o-1");
    expect((await handleInbound(await signedMockRequest(SECRET, other), deps)).body.outcome).toBe("accepted");
    const t = (await store.get<CaseThread>(keys.thread("case_a")))!;
    expect(t.sender).toBe("judge@example.org");
    expect(t.participants).toEqual(["judge@example.org", "other@example.org"]);
    expect(t.last_sender).toBe("other@example.org");
  });

  it("rate-limits one sender", async () => {
    let last = "";
    for (let i = 0; i < 12; i++) {
      const raw = fx("request-code.eml").replace("req-1", `rl-${i}`);
      last = (await handleInbound(await signedMockRequest(SECRET, raw), deps)).body.reason ?? "";
    }
    expect(last).toBe("rate_limited");
  });
});

describe("outbound", () => {
  let store: ReturnType<typeof memoryStore>;
  let provider: ReturnType<typeof mockProvider>;
  let feed: FeedEvent[];
  let out: OutboundDeps;
  beforeEach(async () => {
    store = memoryStore();
    provider = mockProvider(SECRET);
    feed = [];
    out = { store, provider, emit: async (e) => void feed.push(e), now: () => NOW, config: { enabled: true, from: "tom@rail.example.net", fromName: "Tom", domain: "rail.example.net" } };
    await seedCode(store, "K7Q4MZ", "case_a", "sess_a");
    await handleInbound(await signedMockRequest(SECRET, fx("request-code.eml")), { store, provider, emit: async () => {}, now: () => NOW });
  });

  it("kill switch off: records a simulated send and sends nothing", async () => {
    const r = await sendReply({ case_id: "case_a", idempotency_key: "k1", text: "Hello" }, { ...out, config: { ...out.config, enabled: false } });
    expect(r.status).toBe("simulated");
    expect(provider.sent).toHaveLength(0);
    expect(feed[0]).toMatchObject({ kind: "sent", simulated: true, mode: "sandbox" });
  });

  it("sends only to the verified sender, on their thread, with a PDF, once per key", async () => {
    const pdf = buildDemoQuotePdf({ quote_id: "Q-TEST-1", lines: [{ label: "Labour", qty: 2, unit_cents: 6500, source: "test fixture" }], missing: ["machine serial"], date: "2026-12-19" });
    const r = await sendReply({ case_id: "case_a", idempotency_key: "approval:1", text: "Your demo quote.", pdf: { filename: "quote.pdf", content: pdf } }, out);
    expect(r.status).toBe("sent");
    expect(provider.sent).toHaveLength(1);
    const m = provider.sent[0];
    expect(m.to).toBe("judge@example.org");
    expect(m.from).toBe("Tom <tom@rail.example.net>");
    expect(m.subject).toBe("Re: Freezer quote [KAO-K7Q4MZ]");
    expect(m.headers["In-Reply-To"]).toBe("<req-1@mail.example.org>");
    expect(m.headers.References).toContain("<req-1@mail.example.org>");
    expect(m.headers["X-Kaoly-Rail"]).toBe("1");
    expect(m.attachments?.[0].content_type).toBe("application/pdf");
    expect(feed[0]).toMatchObject({ kind: "sent", simulated: false, mode: "live_email" });

    const again = await sendReply({ case_id: "case_a", idempotency_key: "approval:1", text: "Your demo quote." }, out);
    expect(again.status).toBe("already");
    expect(provider.sent).toHaveLength(1);

    // The visitor's reply to our message binds back to the case through In-Reply-To.
    const ourId = m.headers["Message-ID"];
    const reply = fx("request-code.eml").replace(" [KAO-K7Q4MZ]", "").replace("Message-ID: <req-1@mail.example.org>", `In-Reply-To: ${ourId}\r\nMessage-ID: <req-2@mail.example.org>`);
    const ev: FeedEvent[] = [];
    const rr = await handleInbound(await signedMockRequest(SECRET, reply), { store, provider, emit: async (e) => void ev.push(e), now: () => NOW });
    expect(rr.body.outcome).toBe("accepted");
    expect(ev[0].kind).toBe("reply_attached");
  });

  it("two concurrent sends with one key send once", async () => {
    const [a, b] = await Promise.all([
      sendReply({ case_id: "case_a", idempotency_key: "dup", text: "x" }, out),
      sendReply({ case_id: "case_a", idempotency_key: "dup", text: "x" }, out),
    ]);
    expect(provider.sent).toHaveLength(1);
    const statuses = [a.status, b.status].sort();
    expect(statuses[1]).toBe("sent");
    expect(["already", "in_progress"]).toContain(statuses[0]);
  });

  it("retries after a retryable failure, never after an unknown result", async () => {
    provider.nextResults.push({ status: "failed_retryable", reason: "429" });
    expect((await sendReply({ case_id: "case_a", idempotency_key: "r", text: "x" }, out)).status).toBe("failed");
    expect((await sendReply({ case_id: "case_a", idempotency_key: "r", text: "x" }, out)).status).toBe("sent");

    provider.nextResults.push({ status: "unknown", reason: "timeout" });
    expect((await sendReply({ case_id: "case_a", idempotency_key: "u", text: "x" }, out)).status).toBe("failed");
    const second = await sendReply({ case_id: "case_a", idempotency_key: "u", text: "x" }, out);
    expect(second.status).toBe("already");
    expect(provider.sent.filter((s) => s.idempotency_key.startsWith("u:"))).toHaveLength(1);
  });

  it("refuses a case with no verified thread and any address from data/", async () => {
    expect((await sendReply({ case_id: "case_none", idempotency_key: "n", text: "x" }, out)).status).toBe("refused");
    const thread = (await store.get<CaseThread>(keys.thread("case_a")))!;
    await store.set(keys.thread("case_b"), { ...thread, case_id: "case_b", sender: "sav-lyon@brevane-fc.fr", participants: ["sav-lyon@brevane-fc.fr"], last_sender: "sav-lyon@brevane-fc.fr" });
    expect(await sendReply({ case_id: "case_b", idempotency_key: "d", text: "x" }, out)).toEqual({ status: "refused", reason: "data_address" });
    expect(provider.sent).toHaveLength(0);
  });

  it("refuses when enabled without a provider", async () => {
    expect(await sendReply({ case_id: "case_a", idempotency_key: "p", text: "x" }, { ...out, provider: null })).toEqual({ status: "refused", reason: "not_configured" });
  });
});

describe("blocklist", () => {
  it("blocks data addresses and their domains, not neutral addresses", async () => {
    expect(await isDataAddress("SAV-Lyon@brevane-fc.fr")).toBe(true);
    expect(await isDataAddress("anyone@brevane-fc.fr")).toBe(true);
    expect(await isDataAddress("judge@example.org")).toBe(false);
  });
});

describe("pdf", () => {
  it("builds a valid PDF with the demo banner and cents formatting", () => {
    const bytes = buildDemoQuotePdf({ quote_id: "Q-1", lines: [{ label: "Pièce (compresseur)", qty: 1, unit_cents: 824209, source: "commerce/devis.csv DV26-01439" }], missing: [], date: "2026-12-19" });
    const s = Buffer.from(bytes).toString("latin1");
    expect(s.startsWith("%PDF-1.4")).toBe(true);
    expect(s).toContain(PDF_BANNER.toUpperCase());
    expect(s).toContain("8 242,09 EUR");
    expect(s.trimEnd().endsWith("%%EOF")).toBe(true);
    expect(formatEur(-5)).toBe("-0,05 EUR");
  });
});

describe("resend adapter", () => {
  it("fetches the received email and normalises it", async () => {
    const calls: { url: string; init: RequestInit }[] = [];
    const fetchFn = (async (url: string, init: RequestInit) => {
      calls.push({ url, init });
      return new Response(
        JSON.stringify({
          id: "4ef9a417-02e9-4d39-ad75-9611e0fcc33c",
          from: "Jo <judge@example.org>",
          to: ["tom@rail.example.net"],
          subject: "Quote [KAO-K7Q4MZ]",
          text: "Freezer down.\n\nOn Fri, Tom wrote:\n> old",
          html: "<p>Freezer down.</p>",
          headers: { "In-Reply-To": "<a@x.org>", References: "<z@x.org> <a@x.org>" },
          message_id: "<r-1@mail.example.org>",
          authentication: { spf: "pass", dkim: "pass", dmarc: "pass" },
          attachments: [],
        }),
        { status: 200 },
      );
    }) as unknown as typeof fetch;
    const p = resendProvider({ apiKey: "re_test", verifier: async (b) => JSON.parse(b), fetchFn });
    const m = await p.toInbound({ type: "email.received", data: { email_id: "4ef9a417-02e9-4d39-ad75-9611e0fcc33c" } });
    expect(calls[0].url).toBe("https://api.resend.com/emails/receiving/4ef9a417-02e9-4d39-ad75-9611e0fcc33c");
    expect(m!.email).toEqual({
      from: "judge@example.org",
      subject: "Quote [KAO-K7Q4MZ]",
      text: "Freezer down.",
      message_id: "<r-1@mail.example.org>",
      in_reply_to: "<a@x.org>",
      references: ["<z@x.org>", "<a@x.org>"],
      case_code: "K7Q4MZ",
    });
    expect(m!.auth.dmarc).toBe("pass");
    expect(await p.toInbound({ type: "email.sent", data: {} })).toBeNull();
  });

  it("sends with an Idempotency-Key and maps status codes", async () => {
    let seen: RequestInit | undefined;
    const statuses = [200, 429, 422, 500];
    const fetchFn = (async (_u: string, init: RequestInit) => {
      seen = init;
      const s = statuses.shift()!;
      return new Response(s === 200 ? JSON.stringify({ id: "em_1" }) : "{}", { status: s });
    }) as unknown as typeof fetch;
    const p = resendProvider({ apiKey: "re_test", verifier: async () => ({}), fetchFn });
    const msg = { from: "tom@rail.example.net", to: "judge@example.org", subject: "Re: x", text: "t", headers: { "In-Reply-To": "<a@x.org>" }, idempotency_key: "k:1", attachments: [{ filename: "q.pdf", content_type: "application/pdf" as const, content: new Uint8Array([37, 80, 68, 70]) }] };
    expect(await p.send(msg)).toEqual({ status: "accepted", provider_id: "em_1" });
    expect((seen!.headers as Record<string, string>)["Idempotency-Key"]).toBe("k:1");
    const body = JSON.parse(seen!.body as string);
    expect(body.to).toEqual(["judge@example.org"]);
    expect(body.attachments[0].content).toBe("JVBERg==");
    expect((await p.send(msg)).status).toBe("failed_retryable");
    expect((await p.send(msg)).status).toBe("failed_final");
    expect((await p.send(msg)).status).toBe("unknown");
  });
});
