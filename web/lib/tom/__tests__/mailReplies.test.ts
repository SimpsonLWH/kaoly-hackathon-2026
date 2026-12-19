// Owner's live test (19 Dec): customer mail with Tom in Cc, office replies-all. Fixes A-D on Tom's thread replies.
// Mock provider only: nothing leaves the process.
import { beforeEach, describe, expect, it } from "vitest";
import type { Store } from "../../contract";
import { handleInbound, type InboundDeps } from "../../email/inbound";
import { memoryStore } from "../../email/memoryStore";
import type { OutboundDeps } from "../../email/outbound";
import { type MockProvider, mockProvider, signedMockRequest } from "../../email/providers/mock";
import { loadTomData } from "../data";
import { bridgeRailEmail, chooseReply, EMAIL_QUESTION, railEmailAdapter, templateReply } from "../emailBridge";
import { type CaseView, getCaseView, type TomDeps } from "../machine";
import { ruleLlm, type Llm } from "../llm";

const SECRET = `whsec_${Buffer.from("test-secret-for-mock-provider-32b").toString("base64")}`;
const TOM = "tom@brevane.pemblo.com";
const CUSTOMER = "chef@client.example.org";
const OFFICE = "office@brevane.example.org";
const AUTH = "Authentication-Results: mx.cloudflare.net; spf=pass; dkim=pass; dmarc=pass";
const NOW = new Date("2026-12-19T16:22:00Z");

function mail(o: { from: string; to: string; cc?: string; id: string; subject?: string; inReplyTo?: string; body: string }) {
  return [
    AUTH, `From: ${o.from}`, `To: ${o.to}`, o.cc ? `Cc: ${o.cc}` : "",
    `Subject: ${o.subject ?? "Cold room"}`, `Message-ID: <${o.id}@mail.test>`,
    o.inReplyTo ? `In-Reply-To: <${o.inReplyTo}@mail.test>` : "", o.inReplyTo ? `References: <${o.inReplyTo}@mail.test>` : "",
    "Content-Type: text/plain; charset=utf-8",
  ].filter(Boolean).join("\r\n") + "\r\n\r\n" + o.body;
}

let store: Store;
let provider: MockProvider;
let rail: OutboundDeps;
let tom: TomDeps;
let deps: InboundDeps;
let results: Awaited<ReturnType<typeof bridgeRailEmail>>[];

function setup(llm: Llm = ruleLlm) {
  store = memoryStore();
  provider = mockProvider(SECRET);
  rail = { store, provider, config: { enabled: true, from: TOM, domain: "brevane.pemblo.com" }, now: () => NOW };
  tom = { store, data: loadTomData(), llm, now: () => NOW, email: railEmailAdapter(() => rail), mailDomain: "brevane.pemblo.com" };
  results = [];
  deps = {
    store, provider, ownDomain: "brevane.pemblo.com", ownAddress: TOM, requireAuth: true, now: () => NOW,
    createCase: async () => ({ case_id: `case_rail_${Math.random().toString(36).slice(2, 8)}`, session_id: "sess_rail" }),
    enqueue: async (job) => { results.push(await bridgeRailEmail(job, { tom, rail })); },
  };
}
beforeEach(() => setup());

const deliver = async (raw: string) => handleInbound(await signedMockRequest(SECRET, raw), deps);
const LEAK = "Hi, our walk-in cold room is leaking water. Can you send a quote?";
const customerFirst = (body = LEAK) => mail({ from: CUSTOMER, to: OFFICE, cc: TOM, id: "c-1", body });
const officeReplyAll = (body = "Yes, we can do that for you.", id = "o-1") =>
  mail({ from: OFFICE, to: CUSTOMER, cc: TOM, id, subject: "Re: Cold room", inReplyTo: "c-1", body });

describe("A: ask only what pricing needs", () => {
  it("machine and fault clear: no question, the estimate and the review step", async () => {
    await deliver(customerFirst());
    expect(results[0].reply).toBe("ack_ready");
    const view = (await getCaseView(store, results[0].tom_case_id!))!;
    expect(view.quote.state).toBe("ready_for_review");
    const text = provider.sent[0].text;
    expect(text).toContain(`Estimated €${(view.quote.value_cents / 100).toFixed(2)} excl. VAT`);
    expect(text).toMatch(/final quote comes on this thread after review/);
    expect(text).not.toMatch(/serial|\?/i);
    expect(provider.sent[0].attachments ?? []).toHaveLength(0);
    expect(view.approval?.state).toBe("pending");
  });

  it("machine known, fault unknown: asks what the machine does, never the serial number", async () => {
    await deliver(customerFirst("Hi, we need someone to look at our walk-in cold room. Can you send a quote?"));
    expect(results[0].reply).toBe("ack_ask_symptom");
    expect(provider.sent[0].text).toContain(EMAIL_QUESTION.general[0]);
    expect(provider.sent[0].text).not.toMatch(/serial/i);
  });

  it("machine unknown: asks which machine (the only case with the serial number)", async () => {
    await deliver(customerFirst("Hi, something is wrong in our kitchen. Can you send a quote?"));
    expect(results[0].reply).toBe("ack_missing_machine");
    expect(provider.sent[0].text).toMatch(/serial number/);
  });

  it("fault known but not priced yet: the symptom question from the chat flow", () => {
    const view = { quote: { state: "triaging", value_cents: 0 }, meta: { machine_type: "Chambre froide positive", symptom: "leak", detail_given: false } } as unknown as CaseView;
    expect(chooseReply(view, { isNew: true, text: LEAK, machineAnswered: false })).toBe("ack_ask_detail");
    expect(EMAIL_QUESTION.leak[0]).toMatch(/photo of where the water comes from/);
    expect(EMAIL_QUESTION.no_cold[0]).toMatch(/compressor running/);
    const t = templateReply({ kind: "ack_ask_detail", lang: "en", branch: "paris", machine: "walk-in cold room", symptom: "water leak", question: EMAIL_QUESTION.leak[0] });
    expect(t).toContain("photo of where the water comes from");
    expect(t).not.toMatch(/serial/i);
  });
});

describe("B: machine names in the customer's language", () => {
  it("English mail: plain English name", async () => {
    await deliver(customerFirst());
    expect(provider.sent[0].text).toContain("walk-in cold room");
    expect(provider.sent[0].text).not.toContain("Chambre froide");
  });

  it("French mail: French name, French text", async () => {
    await deliver(customerFirst("Bonjour, notre chambre froide fuit. Pouvez-vous nous faire un devis ?"));
    const text = provider.sent[0].text;
    expect(text).toMatch(/^Bonjour/);
    expect(text).toContain("votre chambre froide positive (fuite d'eau)");
    expect(text).toMatch(/Estimation : €\d+\.\d\d HT/);
  });
});

describe("C: office replies on the thread get no auto-reply", () => {
  it("logs the office's reply-all on the timeline and sends nothing", async () => {
    await deliver(customerFirst());
    await deliver(officeReplyAll());
    expect(provider.sent).toHaveLength(1);
    expect(results[1]).toMatchObject({ tom_case_id: results[0].tom_case_id, reply: null, send: "office_logged" });
    const view = (await getCaseView(store, results[0].tom_case_id!))!;
    expect(view.events.some((e) => e.label === "Office replied on the thread")).toBe(true);
    expect(view.meta.thread.at(-1)).toMatchObject({ from: "office", text: "Yes, we can do that for you." });
    expect(view.quote.state).toBe("ready_for_review");
  });

  it("still answers the customer's own replies", async () => {
    await deliver(customerFirst());
    await deliver(officeReplyAll());
    await deliver(mail({ from: CUSTOMER, to: OFFICE, cc: TOM, id: "c-2", subject: "Re: Cold room", inReplyTo: "o-1", body: "When can you come?" }));
    expect(provider.sent).toHaveLength(2);
    expect(results[2].reply).toBe("when");
    expect(provider.sent[1].to).toBe(CUSTOMER);
  });

  it("a redelivered office mail is still silent", async () => {
    await deliver(customerFirst());
    await deliver(officeReplyAll());
    await deliver(officeReplyAll());
    expect(provider.sent).toHaveLength(1);
  });
});

describe("D: no internal case ids in customer text", () => {
  it("keeps TOM- and quote ids out of the body; the subject keeps the thread tag", async () => {
    await deliver(customerFirst());
    await deliver(mail({ from: CUSTOMER, to: OFFICE, cc: TOM, id: "c-2", subject: "Re: Cold room", inReplyTo: "c-1", body: "Can it be cheaper?" }));
    for (const s of provider.sent) {
      expect(s.text).not.toMatch(/TOM-[A-Z2-9]{6}|Q-2026-|Ref:|case /);
      expect(s.subject).toMatch(/\[KAO-[A-Z2-9]{6}\]/);
    }
  });

  it("falls back to the template when the model adds an id, a serial question or a technician", async () => {
    const bad: Llm = { ...ruleLlm, phrase: async () => "Hello, case TOM-ABCDEF is in review. Pascal, our technician, reviews it. Could you send the serial number?" };
    setup(bad);
    await deliver(customerFirst());
    const text = provider.sent[0].text;
    expect(text).not.toMatch(/TOM-|serial|Pascal/);
    expect(text).toContain("walk-in cold room");
  });
});
