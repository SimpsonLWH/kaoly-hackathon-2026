// Readable "prose" for a wiki page: a plain headline, a few short bullets, why it matters.
// Built once at build time by scripts/wiki/prose.ts with Claude, from that page's facts only, then checked here.
// Every number in the prose must be one of the page's numbers or a rounding of one. Every bullet cites facts by id.
import type { WikiFact, WikiPage, WikiProse } from "./types";

export const PROSE_LIMITS = { headlineWords: 12, bulletWords: 15, bullets: 4, overviewBullets: 6, whyWords: 20, titleWords: 5, lineWords: 18 };

/** The model's raw answer, before checks. Citations use the short ids F1..Fn of the prompt. */
export interface RawProse {
  title?: string;
  headline?: string;
  bullets?: { text?: string; cites?: string[] }[];
  why?: string;
  said?: { text?: string; cites?: string[] };
  data?: { text?: string; cites?: string[] };
  verdict?: string;
}

// ---------- numbers ----------

const NUM_RE = /(\d+(?:[,   ]\d{3})*(?:\.\d+)?)(?:\s?(k|K|M|million|bn)\b)?(?![\d])/g;

/** All numbers in text, with k / M multipliers applied. "€1.3M" -> 1300000, "4,864" -> 4864. */
export function numbersIn(text: string): number[] {
  const out: number[] = [];
  for (const m of text.matchAll(NUM_RE)) {
    const n = Number(m[1]!.replace(/[,   ]/g, ""));
    if (!Number.isFinite(n)) continue;
    const mult = m[2] === "k" || m[2] === "K" ? 1e3 : m[2] === "M" || m[2] === "million" ? 1e6 : m[2] === "bn" ? 1e9 : 1;
    out.push(n * mult);
  }
  return out;
}

/** The numbers a page grants: every number in its facts, plus €k figures in euros and cents in euros. */
export function grantedNumbers(page: Pick<WikiPage, "facts" | "contradiction" | "title">): number[] {
  const set = new Set<number>();
  const texts = [page.title, ...page.facts.map((f) => f.text)];
  if (page.contradiction) texts.push(page.contradiction.claim, page.contradiction.finding, page.contradiction.claimed_by);
  // A page that says "In €k" once (a financial table) has all its figures in thousands.
  const pageK = texts.some((t) => /\bin €\s?k\b|\bin k€/i.test(t));
  for (const t of texts) {
    const k = pageK || /€\s?k|k€|\(€k\)|EUR ?k/i.test(t);
    for (const n of numbersIn(t)) {
      set.add(n);
      if (k) set.add(n * 1000);
    }
    // "9 out of 10", "one in five" in a claim: the same share as a percentage.
    for (const m of t.matchAll(/\b(\d{1,2})\s+(?:in|out of)\s+(\d{1,3})\b/g)) set.add((Number(m[1]) / Number(m[2])) * 100);
  }
  for (const f of page.facts) {
    if (typeof f.value === "number") {
      set.add(f.value);
      if (f.unit === "cents") set.add(f.value / 100);
      if (f.unit === "ratio") set.add(f.value * 100);
    }
  }
  return [...set];
}

const close = (n: number, f: number) => Math.abs(n - f) <= Math.max(0.06 * Math.abs(f), 0.5);

/** Numbers in prose that are neither a page number, a rounding of one, nor an "X in Y" share of one. */
export function ungroundedNumbers(text: string, granted: number[]): number[] {
  const bad: number[] = [];
  // "4 in 10", "1 out of 3": a share; must match a percentage or a ratio of two page numbers.
  const shares = [...text.matchAll(/\b(\d{1,2})\s+(?:in|out of)\s+(\d{1,3})\b/g)];
  let rest = text;
  for (const s of shares) {
    const r = Number(s[1]) / Number(s[2]);
    const ok =
      granted.some((p) => p > 0 && p <= 100 && Math.abs(r * 100 - p) <= 6) ||
      granted.some((a) => a > 0 && granted.some((b) => b > a && Math.abs(a / b - r) <= 0.06));
    if (!ok) bad.push(r);
    rest = rest.replace(s[0], " ");
  }
  for (const n of numbersIn(rest)) if (!granted.some((f) => close(n, f))) bad.push(n);
  return bad;
}

const words = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;

// Words a non-technical reader should never see in the main view.
const JARGON = /\.(csv|jsonl|json|md)\b|\bcolumn\b|\bdelimiter\b|\bSCHEMA\b|\bsans_reponse\b|\ben_attente\b|\ba_envoyer\b|\baccepte\b|\brefuse\b|\bn=\d|\bDSO\b(?! \()|_[a-z]+_|\b\d+\.\d+%/i;

/** The first four words of a headline, lower case, without punctuation. Two pages may not share it. */
const WEAK_START = /^(this is|this page|this file|shows|the full record|a record of|tracks)\b/i;

/** True when a stored headline breaks the headline rules and must be written again. */
export function headlineTooLong(h: string): boolean {
  return words(h) > PROSE_LIMITS.headlineWords || WEAK_START.test(h.trim());
}

export function headlineKey(h: string): string {
  return h.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, " ").split(/\s+/).filter(Boolean).slice(0, 4).join(" ");
}

/** Problems with one candidate prose. Empty means it may be used. */
export function checkProse(raw: RawProse, page: WikiPage, shortIds: Map<string, string>, otherHeadlines: Set<string> = new Set()): string[] {
  const p: string[] = [];
  const granted = grantedNumbers(page);
  const text = (label: string, s: string | undefined, max: number) => {
    if (!s || !s.trim()) return p.push(`${label}: empty`);
    // The prompt asks for the limit; a line two words over still reads short.
    if (words(s) > (label === "headline" ? max : max + 2)) p.push(`${label}: ${words(s)} words, max ${max}`);
    const u = ungroundedNumbers(s, granted);
    if (u.length) p.push(`${label}: numbers not in the facts: ${u.join(", ")}`);
    if (JARGON.test(s)) p.push(`${label}: technical words`);
    if (/https?:|@/.test(s)) p.push(`${label}: link`);
  };
  const cites = (label: string, c: string[] | undefined) => {
    if (!c || c.length === 0) return p.push(`${label}: no citation`);
    for (const id of c) if (!shortIds.has(id)) p.push(`${label}: unknown citation ${id}`);
  };
  text("title", raw.title, PROSE_LIMITS.titleWords);
  if (raw.title && /\.(csv|jsonl)|—|\b(Sellsy|EBP|Sage|Aircall|export)\b/i.test(raw.title)) p.push("title: not plain");
  text("headline", raw.headline, PROSE_LIMITS.headlineWords);
  if (raw.headline && WEAK_START.test(raw.headline.trim())) p.push("headline: weak start; lead with the concrete noun and number");
  if (raw.headline && otherHeadlines.has(headlineKey(raw.headline)))
    p.push("headline: its first 4 words match another page's headline; start differently, lead with the concrete noun and number");
  const max = page.type === "company" ? PROSE_LIMITS.overviewBullets : PROSE_LIMITS.bullets;
  const bullets = raw.bullets ?? [];
  if (bullets.length < 2 || bullets.length > max) p.push(`bullets: ${bullets.length}, want 2-${max}`);
  bullets.forEach((b, i) => {
    text(`bullet ${i + 1}`, b.text, PROSE_LIMITS.bulletWords);
    cites(`bullet ${i + 1}`, b.cites);
  });
  const seen = new Set<string>();
  for (const b of bullets) {
    const k = (b.text ?? "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
    if (k && seen.has(k)) p.push("bullets: two bullets say the same thing; delete one");
    seen.add(k);
  }
  text("why", raw.why, PROSE_LIMITS.whyWords);
  if (page.contradiction) {
    text("said", raw.said?.text, PROSE_LIMITS.lineWords);
    cites("said", raw.said?.cites);
    text("data", raw.data?.text, PROSE_LIMITS.lineWords);
    cites("data", raw.data?.cites);
    text("verdict", raw.verdict, PROSE_LIMITS.lineWords);
  }
  return p;
}

/** A checked raw prose with short ids turned into the page's fact ids. */
export function toProse(raw: RawProse, shortIds: Map<string, string>, hash: string): WikiProse {
  const ids = (c: string[] | undefined) => (c ?? []).map((x) => shortIds.get(x)!).filter(Boolean);
  const out: WikiProse = {
    title: raw.title!.trim(),
    headline: raw.headline!.trim(),
    bullets: (raw.bullets ?? []).map((b) => ({ text: b.text!.trim(), facts: ids(b.cites) })),
    why: raw.why!.trim(),
    by: "claude",
    hash,
  };
  if (raw.said?.text) out.said = { text: raw.said.text.trim(), facts: ids(raw.said.cites) };
  if (raw.data?.text) out.data = { text: raw.data.text.trim(), facts: ids(raw.data.cites) };
  if (raw.verdict) out.verdict = raw.verdict.trim();
  return out;
}

const VERDICT_LINE: Record<string, string> = {
  contradicted: "The data does not back this up.",
  partly_supported: "The data backs this up only in part.",
  supported: "The data backs this up.",
  not_measurable: "The data cannot show this.",
};

const cut = (s: string, n: number) => {
  const w = s.replace(/\s+/g, " ").trim().split(" ");
  return w.length <= n ? w.join(" ") : `${w.slice(0, n).join(" ")}…`;
};

/** The plain prose when the model fails twice: built from the facts' own words, cut short. */
export function fallbackProse(page: WikiPage, hash: string): WikiProse {
  const facts: WikiFact[] = page.type === "source" ? page.facts.slice(0, 1) : page.facts.slice(0, 3);
  const out: WikiProse = {
    title: plainTitle(page.title),
    headline: cut(page.summary.split(/(?<=[.!?])\s/)[0] ?? page.title, 14),
    bullets: facts.map((f) => ({ text: cut(f.text, 20), facts: [f.id] })),
    why: "",
    by: "fallback",
    hash,
  };
  const c = page.contradiction;
  if (c) {
    out.said = { text: cut(c.claim, 20), facts: page.facts[0] ? [page.facts[0].id] : [] };
    out.data = { text: cut(c.finding, 20), facts: page.facts[1] ? [page.facts[1].id] : [] };
    out.verdict = VERDICT_LINE[c.verdict] ?? c.verdict;
  }
  return out;
}

/** A plain page title when the model gives none: drops file names, systems and brackets. */
export function plainTitle(title: string): string {
  return title
    .replace(/\s*\((?:[^()]*\.(?:csv|jsonl)|Sellsy|EBP|Sage 100)[^()]*\)/gi, "")
    .replace(/\bexport\b\s*/i, "")
    .replace(/\s+—.*$/, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}
