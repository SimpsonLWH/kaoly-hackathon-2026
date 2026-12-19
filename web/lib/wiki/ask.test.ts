import { describe, expect, it } from "vitest";
import { askWiki, isSmallTalk, STARTERS } from "./ask";

const reply = (text: string) => (async () => new Response(JSON.stringify({ content: [{ type: "text", text }] }), { status: 200 })) as typeof fetch;

describe("wiki ask: small talk and no-match questions", () => {
  it("spots greetings, not company questions", () => {
    for (const q of ["hello", "Bonjour", "hi there", "salut !", "thanks", "who are you?"]) expect(isSmallTalk(q)).toBe(true);
    for (const q of ["Do we bill everything we do?", "hello, how many quotes are waiting?"]) expect(isSmallTalk(q)).toBe(false);
  });
  it("hello gets a friendly reply and three starter questions, without a key", async () => {
    delete process.env.ANTHROPIC_API_KEY;
    const a = await askWiki("hello");
    expect(a.answer).not.toMatch(/No wiki page/);
    expect(a.answer).toMatch(/^Hello/);
    expect(a.suggestions).toEqual(STARTERS.en);
    for (const s of STARTERS.en) expect(a.answer).toContain(s);
  });
  it("bonjour gets the reply in French from Claude, plus French starters", async () => {
    process.env.ANTHROPIC_API_KEY = "test";
    const a = await askWiki("bonjour", { fetchImpl: reply("Bonjour ! Je réponds aux questions sur Brévane.") });
    delete process.env.ANTHROPIC_API_KEY;
    expect(a.mode).toBe("llm");
    expect(a.answer).toMatch(/^Bonjour/);
    expect(a.suggestions).toEqual(STARTERS.fr);
    expect(a.answer).toContain(STARTERS.fr[0]);
  });
  it("an off-topic question falls back to the Overview and contradictions, never a dead end", async () => {
    delete process.env.ANTHROPIC_API_KEY;
    const a = await askWiki("zzqx flurble");
    expect(a.answer).not.toMatch(/No wiki page/);
    expect(a.pages.map((p) => p.slug)).toContain("company");
    expect(a.pages.some((p) => p.slug.startsWith("contradiction-"))).toBe(true);
    expect(a.suggestions).toHaveLength(3);
    process.env.ANTHROPIC_API_KEY = "test";
    let sent = "";
    const spy = (async (_u: unknown, init?: RequestInit) => { sent = String(init?.body); return reply("The wiki does not cover that. I can tell you about unpaid invoices.")(""); }) as typeof fetch;
    const b = await askWiki("zzqx flurble", { fetchImpl: spy });
    delete process.env.ANTHROPIC_API_KEY;
    expect(sent).toContain('slug=\\"company\\"');
    expect(b.mode).toBe("llm");
    expect(b.answer).toContain("You can ask:");
  });
  it("a normal question answers from matching pages, with no starters", async () => {
    delete process.env.ANTHROPIC_API_KEY;
    const a = await askWiki("overdue invoices");
    expect(a.pages.length).toBeGreaterThan(0);
    expect(a.pages[0]!.slug).not.toBe("company");
    expect(a.suggestions).toEqual([]);
  });
  it("a scoped question outside the employee's pages searches the whole brain", async () => {
    delete process.env.ANTHROPIC_API_KEY;
    const a = await askWiki("refrigerant leak inspections", { employee: "emp_tom_01" });
    expect(a.pages.length).toBeGreaterThan(0);
  });
});
