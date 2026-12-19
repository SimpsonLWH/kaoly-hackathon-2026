import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { ALL_QUOTES, displayText } from "../quotes";
import { COURT_STEPS, BEATS, VERDICT_LINE, CLOSING_LINE } from "../beats";
import { FACTS, checkDv2601439, toCents, resolveFacts } from "../evidence";
import { DEFAULT_COST, evaluateCost, decideCost, formatEuros, APPROVAL_THRESHOLD_CENTS } from "../cost";
import { initialState, reduce, keyToAction, motionFor, applyAction, loadState } from "../sequence";
import { memoryStore, recordCostDecision, resetCostDecision, getCostDecision } from "../store";

const DATA = resolve(__dirname, "../../../../data");
const read = (f: string) => readFileSync(resolve(DATA, f), "utf8");

describe("memo quotes", () => {
  it("every quote string appears verbatim in its source file", () => {
    for (const q of ALL_QUOTES) expect(read(q.file), q.id).toContain(q.raw);
  });
  it("line refs point at the quote", () => {
    for (const q of ALL_QUOTES) {
      const lines = read(q.file).split("\n").slice(q.line_start - 1, q.line_end).join("\n");
      expect(lines, q.id).toContain(q.raw);
    }
  });
  it("display text only drops markdown and line breaks", () => {
    for (const q of ALL_QUOTES) expect(q.text).toBe(displayText(q.raw));
    expect(displayText("a **b**\nc")).toBe("a b c");
  });
  it("only cites the two memo files", () => {
    const files = new Set(ALL_QUOTES.map((q) => q.file));
    expect([...files].sort()).toEqual([
      "context-en/documents/cr_codir_2026-11-19.md",
      "context-en/documents/procedure_sauvegarde_2026-10.md",
    ]);
  });
});

describe("court steps", () => {
  it("has 5 typed beats in order", () => {
    expect(BEATS.map((b) => b.beat)).toEqual([1, 2, 3, 4, 5]);
    for (const b of BEATS) { expect(b.quotes.length).toBeGreaterThan(0); expect(b.opens.length).toBeGreaterThan(0); }
  });
  it("uses every evidence fact id and only known ones", () => {
    const used = new Set(COURT_STEPS.flatMap((s) => s.facts));
    expect([...used].sort()).toEqual(Object.keys(FACTS).sort());
  });
  it("opens the required routes", () => {
    const routes = new Set(COURT_STEPS.flatMap((s) => s.opens.map((o) => o.route.split("?")[0])));
    for (const r of ["/", "/team", "/job/thread_billing", "/job/thread_dispatch", "/api/hire", "/present"]) expect(routes.has(r), r).toBe(true);
  });
  it("verdict and closing lines are exact", () => {
    expect(VERDICT_LINE).toBe("The plan was due 30 June 2027. In this scenario, Brévane submits it six months early, and the workflows are already running in Kaoly.");
    expect(CLOSING_LINE).toBe("Brévane can't hire anyone, so it hires software. Kaoly finds the job the company keeps dropping. The company hires that capability, without asking the humans to adopt another app.");
    expect(COURT_STEPS.at(-2)!.claim).toBe(VERDICT_LINE);
    expect(COURT_STEPS.at(-1)!.claim).toBe(CLOSING_LINE);
  });
  it("step ids are unique", () => {
    expect(new Set(COURT_STEPS.map((s) => s.id)).size).toBe(COURT_STEPS.length);
  });
});

describe("evidence", () => {
  it("DV26-01439 matches the brief from the raw row", () => {
    const c = checkDv2601439(read("commerce/devis.csv"));
    expect(c).toMatchObject({
      found: true, agence: "Gennevilliers", client_ref: "CLI-21562", date_demande: "2026-10-02",
      date_envoi: "", amount_cents: 824_209, statut: "a_envoyer", intervention_liee: "INT-IDF-2026-15304",
      days_unsent: 78, a_envoyer_count: 34,
    });
  });
  it("parses French decimals to cents", () => {
    expect(toCents("8242.09")).toBe(824_209);
    expect(toCents("8 242,09")).toBe(824_209);
    expect(toCents("0,1")).toBe(10);
    expect(() => toCents("abc")).toThrow();
  });
  it("hides unverified fact values", () => {
    const r = resolveFacts(["six_days", "parts_43_15"], (id) =>
      id === "six_days" ? { id, value: 6, unit: "days", display: "6 days", verified: true }
        : { id, value: 15, unit: "count", display: "15", verified: false });
    expect(r[0].resolved?.value).toBe(6);
    expect(r[1].resolved).toBeNull();
  });
});

describe("beat 4 cost", () => {
  it("sums total exposure over the term, all lines", () => {
    const e = evaluateCost(DEFAULT_COST);
    expect(e.total_exposure_cents).toBe(e.one_off_cents + e.monthly_cents * DEFAULT_COST.term_months);
    expect(DEFAULT_COST.lines.every((l) => l.estimate === true && l.basis.length > 0)).toBe(true);
  });
  it("blocks approve above €10k and allows escalate", () => {
    const big = { ...DEFAULT_COST, term_months: 24 };
    const e = evaluateCost(big);
    expect(e.total_exposure_cents).toBeGreaterThan(APPROVAL_THRESHOLD_CENTS);
    expect(e.allowed_actions).toEqual(["escalate"]);
    expect(() => decideCost(big, "approve")).toThrow(/Escalate/);
    expect(decideCost(big, "escalate").state).toBe("escalated_to_administrator");
  });
  it("cannot split spend: many small lines still count as one total", () => {
    const split = { ...DEFAULT_COST, term_months: 1, lines: Array.from({ length: 11 }, (_, i) => ({
      id: `p${i}`, label: "piece", kind: "one_off" as const, amount_cents: 99_999, estimate: true as const, basis: "t" })) };
    expect(evaluateCost(split).over_threshold).toBe(true);
  });
  it("exactly €10k is not above the threshold", () => {
    const ten = { ...DEFAULT_COST, lines: [{ id: "x", label: "x", kind: "one_off" as const, amount_cents: 1_000_000, estimate: true as const, basis: "t" }] };
    expect(evaluateCost(ten).over_threshold).toBe(false);
  });
  it("records one decision per round, repeat is a no-op", async () => {
    const s = memoryStore();
    const a = await recordCostDecision(s, DEFAULT_COST, "escalate");
    const b = await recordCostDecision(s, DEFAULT_COST, "approve");
    expect(a.first).toBe(true);
    expect(b.first).toBe(false);
    expect(b.decision.state).toBe("escalated_to_administrator");
    await resetCostDecision(s);
    expect(await getCostDecision(s)).toBeNull();
    expect((await recordCostDecision(s, DEFAULT_COST, "approve")).decision.state).toBe("approved_internal");
  });
  it("formats euros", () => {
    expect(formatEuros(824_209)).toBe("€8,242.09");
    expect(formatEuros(5)).toBe("€0.05");
  });
});

describe("presenter state machine", () => {
  it("one key advances to the end, then finishes", () => {
    let s = initialState();
    for (let i = 0; i < COURT_STEPS.length - 1; i++) s = reduce(s, keyToAction(" ", s)!);
    expect(s.index).toBe(COURT_STEPS.length - 1);
    expect(s.finished).toBe(false);
    s = reduce(s, { type: "next" });
    expect(s.finished).toBe(true);
    expect(s.visited.length).toBe(COURT_STEPS.length);
  });
  it("skip records the skipped step and moves on", () => {
    let s = reduce(initialState(), { type: "skip" });
    expect(s.skipped).toEqual(["opening"]);
    expect(s.index).toBe(1);
    s = reduce(s, { type: "back" });
    expect(s.index).toBe(0);
    expect(reduce(s, { type: "back" }).index).toBe(0);
  });
  it("reduced motion makes the time-lapse static", () => {
    const tl = COURT_STEPS.find((x) => x.kind === "time_lapse")!;
    expect(motionFor(tl, initialState(false))).toBe("animated");
    expect(motionFor(tl, initialState(true))).toBe("static");
    const s = reduce(initialState(), keyToAction("m", initialState())!);
    expect(s.reduced_motion).toBe(true);
    expect(reduce(s, { type: "reset" }).reduced_motion).toBe(true);
  });
  it("goto ignores unknown ids", () => {
    const s = initialState();
    expect(reduce(s, { type: "goto", id: "nope" })).toBe(s);
    expect(reduce(s, { type: "goto", id: "verdict" }).index).toBe(COURT_STEPS.length - 2);
  });
  it("persists through a Store", async () => {
    const st = memoryStore();
    await applyAction(st, { type: "next" });
    expect((await loadState(st)).index).toBe(1);
  });
});
