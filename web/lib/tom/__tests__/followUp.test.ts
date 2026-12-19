// A message typed in a case thread goes to Tom for that case: new fault detail re-prices the quote from past visits.
import { describe, expect, it } from "vitest";
import { memoryStore } from "../../email/memoryStore";
import type { Store } from "../../contract";
import { loadTomData } from "../data";
import { caseFollowUp, followUpSymptom } from "../followUp";
import { intakeRequest, type TomDeps } from "../machine";
import { ruleLlm } from "../llm";

const deps = (): TomDeps => ({ store: memoryStore() as unknown as Store, data: loadTomData(), llm: ruleLlm });

describe("case follow-up", () => {
  it("reads 'it has no power' as an electrical fault", () => {
    expect(followUpSymptom("it has no power")).toBe("electrical");
    expect(followUpSymptom("it won't start")).toBe("electrical");
  });

  it("re-prices the ice cream machine quote for no power, back to ready for review", async () => {
    const d = deps();
    const r = await intakeRequest(d, "sid_test_1234", "i need a quote for the ice cream machine", { requestId: "r1" });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const before = r.view.quote.value_cents;
    const f = await caseFollowUp(d, r.view.case.id, "it has no power");
    expect(f).not.toBeNull();
    if (!f) return;
    console.log(f.reply, f.view.quote.lines.map((l) => l.label));
    expect(f.reply).toMatch(/^Thanks\. /);
    expect(f.reply).not.toMatch(/can'?t|pages don'?t|on your screen/i);
    expect(f.view.quote.state).toBe("ready_for_review");
    expect(f.reply).toContain(`€${(f.view.quote.value_cents / 100).toFixed(2)}`);
    expect(["requoted", "confirmed", "diagnosis"]).toContain(f.kind);
    if (f.kind === "requoted") expect(f.view.quote.value_cents).not.toBe(before);
    expect(f.view.approval?.amount_cents).toBe(f.view.quote.value_cents);
  });

  it("answers a timing question with a slot and hands it to Dispatch", async () => {
    const d = deps();
    const r = await intakeRequest(d, "sid_test_5678", "i need a quote for the ice cream machine", { requestId: "r2" });
    if (!r.ok) throw new Error("intake failed");
    const f = await caseFollowUp(d, r.view.case.id, "when can you come?");
    console.log(f?.reply);
    expect(f?.kind).toBe("dispatch");
    expect(f?.reply).toMatch(/Dispatch/);
  });
});
