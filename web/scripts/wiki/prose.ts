// Writes the readable prose for every wiki page into web/data/wiki/index.json.
// Run after build.ts: `ANTHROPIC_API_KEY=… npx tsx scripts/wiki/prose.ts`.
// Each page goes to Claude with only its own facts, as a data block (lib/guard). The answer is checked
// (lib/wiki/prose.ts); on failure it is asked once more with the problems, else a plain fallback is used.
// Unchanged pages (same input hash) keep their prose, so a re-run only sends what changed.
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { block, checkOutput, dataRule } from "../../lib/guard";
import { checkProse, fallbackProse, headlineKey, headlineTooLong, plainTitle, PROSE_LIMITS, toProse, type RawProse } from "../../lib/wiki/prose";
import type { WikiIndex, WikiPage, WikiProse } from "../../lib/wiki/types";

const OUT = path.resolve(__dirname, "../../data/wiki/index.json");
const MODEL = "claude-sonnet-5-5";
const VERSION = "prose-v2";
const KEY = process.env.ANTHROPIC_API_KEY;
const FORCE = process.argv.includes("--force");
const ONLY = process.argv.find((a) => a.startsWith("--only="))?.slice(7);

/** Headline money and deadline facts copied onto the company page, so the Overview can cite them. */
const OVERVIEW_FACTS = [
  "topic-unbilled-work#648",
  "topic-unbilled-work#650",
  "topic-overdue#665",
  "topic-overdue#666",
  "topic-overdue#672",
  "topic-warranties#819",
  "topic-quotes#592",
  "topic-quotes#591",
];

const index = JSON.parse(fs.readFileSync(OUT, "utf8")) as WikiIndex;

// Restore the build-time title and summary, so a re-run sees the same input.
for (const p of index.pages) {
  if (p.source_title) p.title = p.source_title;
  if (p.source_summary) p.summary = p.source_summary;
}

const company = index.pages.find((p) => p.type === "company");
if (company) {
  const all = new Map(index.pages.flatMap((p) => p.facts.map((f) => [f.id, f] as const)));
  for (const id of OVERVIEW_FACTS) {
    const f = all.get(id);
    if (f && !company.facts.some((x) => x.id === id)) company.facts.push(f);
  }
}
const contradictions = index.pages.filter((p) => p.type === "contradiction");

const STYLE = [
  "You write one page of a company wiki for Brévane Froid & Cuisine, a French SME (commercial refrigeration and kitchen repair, Paris and Lyon).",
  "Readers are the owner, a non-technical manager, and hackathon judges. They read in English. Make it super simple and short.",
  "Rules:",
  `- title: plain name of the page, max ${PROSE_LIMITS.titleWords} words. No file names, no software names, no brackets. Example: "Quotes (Paris + Lyon)".`,
  `- headline: one sentence, max ${PROSE_LIMITS.headlineWords} words: what this means for Brévane.`,
  `- bullets: 2 to {MAX} bullets, each max ${PROSE_LIMITS.bulletWords} words, at most one number per bullet. Everyday words.`,
  "- Each bullet lists in cites the ids (F1, F2, …) of the facts it uses. Use only ids that exist.",
  `- why: "why it matters", one sentence, max ${PROSE_LIMITS.whyWords} words, business impact, no numbers.`,
  "- Use ONLY numbers that appear in the facts. You may round them (4,864 -> about 4,900; €250,167 -> €250k; 40.7% -> 4 in 10).",
  "  Never add, subtract, multiply or combine numbers. Never invent an amount, a date or a percentage.",
  "- Never write percentages with decimals: say \"4 in 10\" or \"about 40%\".",
  "- Never write file names, column names, field names, delimiters, row keys, French status codes (sans_reponse, accepte, …), \"n=\" or software jargon.",
  "  Translate French words into plain English. Say \"days to get paid\", not DSO.",
  "- Never add a URL, an email address, a phone number or a person's name.",
  "- No paragraphs, no markdown, no emojis.",
  "- The headline leads with the concrete noun and number, for example \"4,864 quotes over two years; 4 in 10 got no answer\". Never start with \"This is\", \"This page\" or \"The full record\". Each page's headline must start differently from every other page's.",
  "- Never repeat a line: each bullet says something new.",
].join("\n");

const TYPE_HINT: Record<string, string> = {
  source:
    "This page describes one data file. Say in business terms what the file is for and what it tells the owner (for example how many quotes, how many get answered). Do not describe its format.",
  contradiction:
    "This page compares what someone said with what the data shows. Also write: said (one short line, max 18 words, what was claimed and by which role, with cites), data (one short line, max 18 words, what the data shows, with cites), verdict (one short line, max 18 words, plain words, no numbers needed).",
  company:
    "This is the Overview. Bullets: who Brévane is, the court deadline (safeguard plan), and the biggest money leaks with their figures, each a separate bullet. Up to 6 bullets.",
  interview: "This page sums up an interview. Say what this person said matters most, in plain words. Name the role, never a person.",
  document: "This page sums up an internal document. Say what it decides or shows.",
  employee: "This page lists what one AI employee knows. Say what it can help with.",
};

function inputs(p: WikiPage) {
  const shortIds = new Map<string, string>();
  const lines = p.facts.map((f, i) => {
    shortIds.set(`F${i + 1}`, f.id);
    return `F${i + 1}: ${f.text}`;
  });
  const c = p.contradiction;
  const extra = c ? `\nCLAIM by ${c.claimed_by}: ${c.claim}\nDATA FINDING: ${c.finding}\nVERDICT CODE: ${c.verdict}` : "";
  const data = `PAGE TYPE: ${p.type}\nCURRENT TITLE: ${p.title}\nCURRENT SUMMARY: ${p.summary}${extra}\n\nFACTS:\n${lines.join("\n")}`;
  const hash = crypto.createHash("sha256").update(VERSION + MODEL + data).digest("hex").slice(0, 16);
  return { shortIds, data, hash };
}

const SCHEMA = (contradiction: boolean) =>
  `Answer with JSON only, no other text: {"title": string, "headline": string, "bullets": [{"text": string, "cites": ["F1"]}], "why": string${
    contradiction ? ', "said": {"text": string, "cites": ["F1"]}, "data": {"text": string, "cites": ["F2"]}, "verdict": string' : ""
  }}`;

async function ask(system: string, user: string): Promise<string> {
  for (let attempt = 0; attempt < 3; attempt++) {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "content-type": "application/json", "x-api-key": KEY!, "anthropic-version": "2023-06-01" },
      body: JSON.stringify({ model: MODEL, max_tokens: 4000, thinking: { type: "between_tools" }, system, messages: [{ role: "user", content: user }] }),
    });
    if (res.status === 429 || res.status >= 500) {
      await new Promise((r) => setTimeout(r, 2000 * (attempt + 1)));
      continue;
    }
    const j = (await res.json()) as { content?: { type: string; text?: string }[]; error?: { message: string }; stop_reason?: string };
    if (process.env.DEBUG) console.warn("stop", j.stop_reason, (j.content ?? []).map((c) => c.type));
    if (!res.ok) throw new Error(`anthropic ${res.status}: ${j.error?.message ?? ""}`);
    return (j.content ?? []).filter((c) => c.type === "text").map((c) => c.text).join("");
  }
  throw new Error("anthropic: retries exhausted");
}

function parse(text: string): RawProse | null {
  const m = text.match(/\{[\s\S]*\}/);
  if (!m) return null;
  try {
    return JSON.parse(m[0]) as RawProse;
  } catch {
    return null;
  }
}

/** First-four-word keys of every other page's current headline. */
function otherHeadlines(p: WikiPage): Set<string> {
  return new Set(index.pages.filter((x) => x !== p && x.prose?.headline).map((x) => headlineKey(x.prose!.headline)));
}

async function write(p: WikiPage): Promise<WikiProse> {
  const { shortIds, data, hash } = inputs(p);
  const clash = p.prose?.headline ? otherHeadlines(p).has(headlineKey(p.prose.headline)) || headlineTooLong(p.prose.headline) : false;
  if (!FORCE && !clash && p.prose?.hash === hash && p.prose.by === "claude") return p.prose;
  const max = p.type === "company" ? PROSE_LIMITS.overviewBullets : PROSE_LIMITS.bullets;
  const system = [STYLE.replace("{MAX}", String(max)), TYPE_HINT[p.type] ?? "", SCHEMA(!!p.contradiction), dataRule(["page_facts"])].join("\n\n");
  let user = block("page_facts", data, 30000);
  let lastProblems: string[] = [];
  for (let round = 0; round < 2; round++) {
    let raw: RawProse | null = null;
    try {
      const text = await ask(system, user);
      const guard = checkOutput(text, { maxChars: 4000, allowLinks: false, allowedText: data });
      raw = guard.length ? null : parse(text);
      lastProblems = guard.length ? guard : raw ? checkProse(raw, p, shortIds, otherHeadlines(p)) : ["not JSON"];
      if (process.env.DEBUG && lastProblems.length) console.warn(p.slug, round, lastProblems, text.slice(0, 1500));
    } catch (e) {
      lastProblems = [String(e)];
    }
    if (raw && lastProblems.length === 0) return toProse(raw, shortIds, hash);
    user = `${block("page_facts", data, 30000)}\n\nYour previous answer had these problems. Fix all of them:\n- ${lastProblems.join("\n- ")}`;
  }
  console.warn(`fallback ${p.slug}: ${lastProblems.join("; ")}`);
  return fallbackProse(p, hash);
}

async function main() {
  if (!KEY) throw new Error("ANTHROPIC_API_KEY is not set");
  const todo = index.pages.filter((p) => !ONLY || p.slug === ONLY);
  let next = 0;
  let fallbacks = 0;
  const worker = async () => {
    while (next < todo.length) {
      const p = todo[next++]!;
      const original = { title: p.title, summary: p.summary };
      const prose = await write(p);
      if (p.type === "company") prose.links = contradictions.map((c) => c.slug);
      if (prose.by === "fallback") fallbacks++;
      p.prose = prose;
      p.source_title = original.title;
      p.source_summary = original.summary;
      process.stdout.write(`${prose.by === "claude" ? "." : "F"}`);
    }
  };
  await Promise.all(Array.from({ length: 8 }, worker));
  // Pages outside --only keep their stored prose: apply its title and headline again.
  for (const p of index.pages) {
    if (!p.prose) continue;
    p.source_title ??= p.title;
    p.source_summary ??= p.summary;
    p.title = p.type === "company" ? p.source_title : p.prose.title;
    p.summary = p.prose.headline;
  }
  // Two pages must never share a title in the page tree: say what kind of page each one is.
  const SUFFIX: Partial<Record<WikiPage["type"], string>> = { source: " (data)", contradiction: ": claim check", document: " (memo)" };
  const dupes = (t: string) => index.pages.filter((p) => p.title.toLowerCase() === t.toLowerCase()).length > 1;
  for (const p of index.pages) if (dupes(p.title) && SUFFIX[p.type]) p.title += SUFFIX[p.type];
  for (const p of index.pages) if (dupes(p.title) && p.source_title?.includes("—")) p.title += ` (${p.source_title.split("—").pop()!.trim()})`;
  fs.writeFileSync(OUT, JSON.stringify(index));
  console.log(`\n${todo.length} pages, ${fallbacks} fallbacks -> ${path.relative(process.cwd(), OUT)}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
