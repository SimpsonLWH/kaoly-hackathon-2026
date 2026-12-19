import { describe, expect, it } from "vitest";
import { classify, handoff, readFilters } from "../niche";
import { nicheAnswer } from "../niche-answer";

describe("niche router", () => {
  it("routes each request to one niche", () => {
    expect(classify("how much do restaurant chains owe us?")).toBe("billing");
    expect(classify("who is free Thursday morning in Lyon?")).toBe("dispatch");
    expect(classify("which jobs are waiting for compressors?")).toBe("parts");
    expect(classify("whats our overdeu totl")).toBe("billing");
    expect(classify("which jobs are wating for compresors?")).toBe("parts");
  });
  it("reads filters", () => {
    const f = readFilters("chase the 5 biggest overdue invoices in Lyon from March");
    expect(f).toMatchObject({ branch: "lyon", month: 3, top: 5, act: true });
  });
  it("hands off out-of-niche requests with a link", async () => {
    const r = await nicheAnswer("parts", "how much do hotels owe us?", null);
    expect(r.handoff).toBe("billing");
    expect(r.text).toBe(handoff("parts", "billing", false));
    expect(r.text).toContain("/team/employee/emp_billing_01");
  });
  it("computes the overdue total from the invoices", async () => {
    const r = await nicheAnswer("billing", "what's our overdue total?", null);
    expect(r.text).toMatch(/€1,93\d,\d{3}\.\d\d incl\. VAT/);
  });
});

describe("self-intro is never a hand-off", () => {
  const asks = ["what do you do", "who are you", "help", "hi", "what can you do?", "que fais-tu ?"];
  for (const niche of ["billing", "dispatch", "parts"] as const) {
    for (const q of asks) {
      it(`${niche}: "${q}"`, async () => {
        const r = await nicheAnswer(niche, q, null);
        expect(r.handoff).toBeUndefined();
        expect(r.text).not.toMatch(/outside my job|Ask them|pas mon domaine/);
        expect(r.text).toMatch(/\d/);
        expect((r.text.match(/#act=ask%3A/g) ?? []).length).toBe(3);
      });
    }
  }
  it("Dispatch names its live clash count", async () => {
    const r = await nicheAnswer("dispatch", "what do you do", null);
    expect(r.text).toMatch(/^I book technicians for accepted jobs and catch clashes\. Right now \d+ clashes affect \d+ jobs\./);
  });
  it("Tom introduces himself with the never-sent count", async () => {
    const { introAnswer } = await import("../niche-answer");
    expect(introAnswer("tom", false).text).toMatch(/34 quotes are drafted and never sent/);
  });
  it("a clearly other-domain request still hands off", async () => {
    expect((await nicheAnswer("dispatch", "how much do hotels owe us?", null)).handoff).toBe("billing");
  });
});
