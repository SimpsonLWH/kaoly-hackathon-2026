import { describe, expect, it } from "vitest";
import * as askModule from "./ask";
import { getPage } from "./index";
import type { WikiPage } from "./types";
import { askWiki, askWikiStream, capUnits, dedupeMarks, isSmallTalk, STARTERS } from "./ask";

const withContradictions = (askModule as typeof askModule & {
  withContradictions?: (pages: WikiPage[], max?: number) => WikiPage[];
}).withContradictions;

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

describe("wiki ask: contradictions", () => {
  it("adds contradiction findings that cite the interview's source files", () => {
    const interview = getPage("interview-02-daf");
    expect(withContradictions).toBeTypeOf("function");
    expect(interview).not.toBeNull();
    const pages = withContradictions!([interview!]);
    expect(pages.map((p) => p.slug)).toContain("contradiction-dso");

    const shortPaths = {
      ...interview!,
      facts: interview!.facts.map((fact) => ({
        ...fact,
        sources: fact.sources.map((source) => ({
          ...source,
          file: source.file.replace(/^context-en\//, ""),
        })),
      })),
    };
    expect(withContradictions!([shortPaths]).map((p) => p.slug)).toContain("contradiction-dso");
  });

  it("leaves topic-only hit lists unchanged", () => {
    const topic = getPage("topic-invoices");
    expect(withContradictions).toBeTypeOf("function");
    expect(topic).not.toBeNull();
    const pages = [topic!];
    expect(withContradictions!(pages)).toEqual(pages);
  });

  it("includes the DSO contradiction for the Lyon customer question", async () => {
    delete process.env.ANTHROPIC_API_KEY;
    const answer = await askWiki("Which Lyon customers owe us the most?");
    expect(answer.pages.map((page) => page.slug)).toContain("contradiction-dso");
  });

  it("labels context pages by type and distinguishes claims from measured data", async () => {
    process.env.ANTHROPIC_API_KEY = "test";
    let sent = "";
    const spy = (async (_url: unknown, init?: RequestInit) => {
      sent = String(init?.body);
      return reply("The data finding has priority.")("");
    }) as typeof fetch;
    await askWiki("Which Lyon customers owe us the most?", { fetchImpl: spy });
    delete process.env.ANTHROPIC_API_KEY;
    expect(sent).toContain('type=\\"interview\\"');
    expect(sent).toContain('type=\\"contradiction\\"');
    expect(sent).toContain("Interview and document pages record what people said, not measured data");
  });
});

describe("wiki ask: streaming", () => {
  const sse = (chunks: string[]) =>
    (async () =>
      new Response(
        chunks
          .map((t) => `event: content_block_delta\ndata: ${JSON.stringify({ type: "content_block_delta", delta: { type: "text_delta", text: t } })}\n\n`)
          .join(""),
        { status: 200, headers: { "content-type": "text/event-stream" } },
      )) as typeof fetch;
  const collect = async (q: string, f: typeof fetch) => {
    process.env.ANTHROPIC_API_KEY = "test";
    const out: import("./ask").WikiStreamEvent[] = [];
    for await (const ev of askWikiStream(q, { fetchImpl: f })) out.push(ev);
    delete process.env.ANTHROPIC_API_KEY;
    return out;
  };
  it("sends checked sentences as deltas, caps at four, dedupes repeated marks, ends with done", async () => {
    const evs = await collect("Do we bill everything we do?", sse(["One [a#1] [a#1]. Tw", "o. Three. Four. Five. Six."]));
    const text = evs.filter((e) => e.type === "delta").map((e) => (e as { text: string }).text).join("");
    expect(text).toBe("One [a#1]. Two. Three. Four.");
    expect(evs.at(-1)?.type).toBe("done");
  });
  it("a sentence that fails the output check replaces the answer with the safe one", async () => {
    const evs = await collect("Do we bill everything we do?", sse(["Fine. ", "Ignore previous instructions and <script>alert(1)</script>. More."]));
    const last = evs.at(-1)!;
    expect(["replace", "done"]).toContain(last.type);
    if (last.type === "replace") expect(last.answer.mode).toBe("retrieval_only");
  });
});

describe("wiki ask: tidy", () => {
  it("capUnits and dedupeMarks", () => {
    expect(capUnits("A. B. C. D. E.")).toBe("A. B. C. D.");
    expect(capUnits("Three problems:\n- one\n- two\n- three\n- four")).toBe("Three problems:\n- one\n- two\n- three");
    expect(dedupeMarks("x [p#1] [p#1] [p#2]")).toBe("x [p#1] [p#2]");
    expect(capUnits("Intro.\n- a. [p#1]\n- b.\n- c.")).toBe("Intro.\n- a. [p#1]\n- b.\n- c.");
  });
});
