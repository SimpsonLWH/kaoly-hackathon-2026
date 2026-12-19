import { beforeEach, describe, expect, it } from "vitest";
import type { FeedEvent, Handoff } from "../../contract";
import { loadTomData } from "../data";
import { memoryStore } from "../memoryStore";
import { accept, approve, getCaseView, intakeBakery, intakeEmail, keys, reject, type EmailAdapter, type OutboundEmail, type TomDeps } from "../machine";
import { renderQuotePdf } from "../quotePdf";

const data = loadTomData();
let t = Date.parse("2026-12-19T10:00:00Z");
const now = () => new Date((t += 1000));
let deps: TomDeps;
beforeEach(() => {
  deps = { store: memoryStore(), data, now };
});

const kinds = (evs: FeedEvent[]) => evs.map((e) => e.kind);

describe("bakery golden path", () => {
  it("runs intake -> chase -> simulated reply -> draft -> approve -> sandbox send -> accept -> handoff", async () => {
    const r = await intakeBakery(deps, "sess_a");
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const v = r.view;
    expect(v.quote.state).toBe("ready_for_review");
    expect(kinds(v.events)).toEqual(["request_received", "record_created", "data_consulted", "missing_info", "chase_sent", "reply_attached", "draft_ready"]);
    expect(v.events.every((e) => typeof e.simulated === "boolean" && e.mode)).toBe(true);
    const reply = v.events.find((e) => e.kind === "reply_attached")!;
    expect(reply.simulated).toBe(true);
    expect(reply.label).toMatch(/^Reply from \S+ \(technician\)/);
    expect(v.meta.thread.find((m) => m.kind === "reply")?.label).toMatch(/^Reply from \S+ \(technician\)$/);
    expect(v.events.find((e) => e.kind === "chase_sent")!.simulated).toBe(true);
    // Lines are tied to data: travel 79, labour 1.5h x 92, one catalogue seal.
    expect(v.quote.lines[0].unit_cents).toBe(7900);
    expect(v.quote.lines[1]).toMatchObject({ qty: 1.5, unit_cents: 9200 });
    expect(v.quote.lines[2].source?.file).toBe("stock/catalogue_pieces.csv");
    expect(v.quote.lines.every((l) => l.source)).toBe(true);
    expect(Number.isInteger(v.quote.value_cents)).toBe(true);
    expect(v.approval?.state).toBe("pending");
    expect(v.clocks.request_to_review_ready_ms).toBeGreaterThan(0);
    expect(v.clocks.request_to_send_ms).toBeNull();

    const pdf = new TextDecoder("latin1").decode(renderQuotePdf(v));
    expect(pdf.startsWith("%PDF-1.4")).toBe(true);
    expect(pdf).toContain("This quote is not a commercial offer");

    const a = await approve(deps, v.case.id);
    expect(a.ok && a.view.quote.state).toBe("sent");
    if (!a.ok) return;
    expect(a.view.quote.sent_simulated).toBe(true);
    expect(a.view.quote.sent_at).toBeUndefined();
    expect(a.view.clocks.request_to_sandbox_send_ms).toBeGreaterThan(0);
    expect(a.view.events.find((e) => e.kind === "sent")).toMatchObject({ simulated: true, mode: "sandbox" });

    const acc = await accept(deps, v.case.id);
    expect(acc.ok && acc.view.quote.state).toBe("accepted");
    const ids = await deps.store.range<string>(keys.handoffs("emp_dispatch_01"), 0, -1);
    expect(ids).toHaveLength(1);
    const h = await deps.store.get<Handoff>(keys.handoff(ids[0]));
    expect(h).toMatchObject({ kind: "accepted_job", to: "emp_dispatch_01", consumed_at: null, correlation_id: v.case.id });
    // Accept twice: one handoff.
    await accept(deps, v.case.id);
    expect(await deps.store.range(keys.handoffs("emp_dispatch_01"), 0, -1)).toHaveLength(1);
  });

  it("keeps one case per visitor session and isolates sessions", async () => {
    const a1 = await intakeBakery(deps, "sess_a");
    const a2 = await intakeBakery(deps, "sess_a");
    const b = await intakeBakery(deps, "sess_b");
    if (!a1.ok || !a2.ok || !b.ok) throw new Error("intake failed");
    expect(a2.already).toBe(true);
    expect(a2.view.case.id).toBe(a1.view.case.id);
    expect(b.view.case.id).not.toBe(a1.view.case.id);
    const sessA = await deps.store.range<FeedEvent>("feed:session:sess_a", 0, -1);
    expect(sessA.every((e) => e.session_id === "sess_a")).toBe(true);
  });
});

describe("approval idempotency", () => {
  it("double approve sends once and counts the ledger once", async () => {
    const r = await intakeBakery(deps, "sess_c");
    if (!r.ok) throw new Error();
    const [x, y] = await Promise.all([approve(deps, r.view.case.id), approve(deps, r.view.case.id)]);
    expect(x.ok && y.ok).toBe(true);
    const third = await approve(deps, r.view.case.id);
    expect(third.ok && third.already).toBe(true);
    const v = (await getCaseView(deps.store, r.view.case.id))!;
    expect(v.events.filter((e) => e.kind === "approved")).toHaveLength(1);
    expect(v.events.filter((e) => e.kind === "sent")).toHaveLength(1);
    expect(await deps.store.incrBy(keys.ledgerTotal("pipeline"), 0)).toBe(v.quote.value_cents);
  });
});

describe("reject", () => {
  it("rejects once, blocks approve and accept", async () => {
    const r = await intakeBakery(deps, "sess_d");
    if (!r.ok) throw new Error();
    const id = r.view.case.id;
    const rj = await reject(deps, id, "operator", "labour too high");
    expect(rj.ok && rj.view.quote.state).toBe("rejected");
    if (rj.ok) expect(rj.view.approval?.state).toBe("rejected");
    const again = await reject(deps, id);
    expect(again.ok && again.already).toBe(true);
    const ap = await approve(deps, id);
    expect(ap.ok).toBe(false);
    if (!ap.ok) expect(ap.status).toBe(409);
    const ac = await accept(deps, id);
    expect(ac.ok).toBe(false);
    expect(await deps.store.incrBy(keys.ledgerTotal("pipeline"), 0)).toBe(0);
  });
});

describe("email intake", () => {
  const mail = (o: Partial<Parameters<typeof intakeEmail>[1]> = {}) => ({
    from: "judge@example.test", subject: "Freezer down", text: "Notre congélateur est en panne, pouvez-vous faire un devis ?",
    message_id: "<m1@example.test>", ...o,
  });

  it("uses the same pipeline, sends once through the adapter, retries after failure, accepts by reply", async () => {
    const sent: OutboundEmail[] = [];
    let fail = true;
    const adapter: EmailAdapter = {
      async send(m) {
        if (fail) {
          fail = false;
          throw new Error("provider down");
        }
        sent.push(m);
        return {};
      },
    };
    deps.email = adapter;
    const out = await intakeEmail(deps, mail());
    if (out.handled !== "new_case" || !out.result.ok) throw new Error(JSON.stringify(out));
    const v = out.result.view;
    expect(v.quote.state).toBe("ready_for_review");
    expect(v.events[0]).toMatchObject({ kind: "request_received", simulated: false, mode: "live_email" });
    expect(JSON.stringify(v)).not.toContain("judge@example.test");

    expect((await intakeEmail(deps, mail())).handled).toBe("duplicate");
    expect((await intakeEmail(deps, mail({ message_id: "<auto@x>", auto_submitted: true }))).handled).toBe("ignored");

    const first = await approve(deps, v.case.id);
    expect(first.ok).toBe(false);
    expect(sent).toHaveLength(0);
    const retry = await approve(deps, v.case.id);
    expect(retry.ok && retry.view.quote.state).toBe("sent");
    expect(sent).toHaveLength(1);
    expect(sent[0].to).toBe("judge@example.test");
    expect(sent[0].in_reply_to).toBe("<m1@example.test>");
    expect(sent[0].attachments[0].content_type).toBe("application/pdf");
    if (retry.ok) expect(retry.view.quote.sent_at).toBeTruthy();
    await approve(deps, v.case.id);
    expect(sent).toHaveLength(1);

    // Stranger reply on the thread cannot accept.
    const stranger = await intakeEmail(deps, mail({ from: "other@example.test", message_id: "<m2@x>", in_reply_to: sent[0].message_id, text: "I accept" }));
    if (stranger.handled !== "updated" || !stranger.result.ok) throw new Error();
    expect(stranger.result.view.quote.state).toBe("sent");

    const ok = await intakeEmail(deps, mail({ message_id: "<m3@x>", in_reply_to: sent[0].message_id, subject: "Re: quote", text: "I accept, go ahead" }));
    if (ok.handled !== "updated" || !ok.result.ok) throw new Error();
    expect(ok.result.view.quote.state).toBe("accepted");
  });

  it("blocks on unknown machine and resumes when the requester names it", async () => {
    const out = await intakeEmail(deps, mail({ subject: "Help", text: "Something is broken, need a quote", message_id: "<n1@x>" }));
    if (out.handled !== "new_case" || !out.result.ok) throw new Error();
    expect(out.result.view.quote.state).toBe("blocked_chasing");
    const code = out.result.view.meta.case_code;
    const next = await intakeEmail(deps, mail({ subject: "Re: Help", text: `It is the vitrine. ${code}`, message_id: "<n2@x>" }));
    if (next.handled !== "updated" || !next.result.ok) throw new Error();
    expect(next.result.view.meta.machine_type).toBe("Vitrine réfrigérée");
    expect(next.result.view.quote.state).toBe("ready_for_review");
  });
});
