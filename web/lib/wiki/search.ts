import type { WikiFact, WikiPage, WikiSearchHit } from "./types";

/** Lowercase, strip accents, split on non-alphanumerics. Keeps part refs like "comp-pol-100" as tokens too. */
export function tokenize(text: string): string[] {
  const base = text.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  const out = base.split(/[^a-z0-9]+/).filter((t) => t.length > 1 && !STOP.has(t));
  for (const m of base.matchAll(/[a-z]{4,5}-[a-z]{3}-\d{3}|[a-z]{2,4}-\d{4}-\d{4,5}|cli-\d{5}|411ly\d{4}|ly\d{2}-\d{4}/g)) out.push(m[0]);
  return out;
}
const STOP = new Set("the a an and or of to in on for is are was were be by with at as from that this it its what which who how do does did not no vs per de la le les des du et en un une".split(" "));

interface Doc { page: WikiPage; tf: Map<string, number>; len: number; factTokens: Set<string>[] }

export class WikiSearch {
  private docs: Doc[];
  private df = new Map<string, number>();
  private avg: number;
  constructor(pages: WikiPage[]) {
    this.docs = pages.map((page) => {
      // title and tags weigh 3x, summary 2x, facts 1x
      const toks = [
        ...Array(3).fill([...tokenize(page.title), ...tokenize(page.tags.join(" "))]).flat(),
        ...Array(2).fill(tokenize(page.summary)).flat(),
        ...page.facts.flatMap((f) => tokenize(f.text)),
      ] as string[];
      const tf = new Map<string, number>();
      for (const t of toks) tf.set(t, (tf.get(t) ?? 0) + 1);
      for (const t of tf.keys()) this.df.set(t, (this.df.get(t) ?? 0) + 1);
      return { page, tf, len: toks.length, factTokens: page.facts.map((f) => new Set(tokenize(f.text))) };
    });
    this.avg = this.docs.reduce((a, d) => a + d.len, 0) / Math.max(1, this.docs.length);
  }

  /** A word the pages do not hold, swapped for the closest word they do ("tehcnical" is "technical"). */
  private fix(t: string): string {
    if (this.df.has(t) || t.length < 4 || /\d/.test(t)) return t;
    const max = t.length >= 7 ? 2 : 1;
    let best = t;
    let bestD = max + 1;
    let bestN = 0;
    for (const [w, n] of this.df) {
      if (Math.abs(w.length - t.length) > max) continue;
      const d = editDistance(t, w, max);
      if (d < bestD || (d === bestD && n > bestN)) {
        best = w;
        bestD = d;
        bestN = n;
      }
    }
    return bestD <= max ? best : t;
  }

  search(q: string, opts: { limit?: number; employee?: string; type?: string } = {}): WikiSearchHit[] {
    const qt = [...new Set(tokenize(q).map((t) => this.fix(t)))];
    if (!qt.length) return [];
    const N = this.docs.length;
    const k1 = 1.2, b = 0.75;
    const hits: WikiSearchHit[] = [];
    for (const d of this.docs) {
      if (opts.employee && !d.page.employees.includes(opts.employee)) continue;
      if (opts.type ? d.page.type !== opts.type : d.page.type === "employee") continue; // employee pages repeat topic facts
      let score = 0;
      for (const t of qt) {
        const f = d.tf.get(t);
        if (!f) continue;
        const n = this.df.get(t) ?? 0;
        const idf = Math.log(1 + (N - n + 0.5) / (n + 0.5));
        score += (idf * f * (k1 + 1)) / (f + k1 * (1 - b + (b * d.len) / this.avg));
      }
      if (score <= 0) continue;
      const matched: WikiFact[] = d.page.facts
        .map((f, i) => ({ f, s: qt.filter((t) => d.factTokens[i].has(t)).length }))
        .filter((x) => x.s > 0)
        .sort((a, c) => c.s - a.s)
        .slice(0, 3)
        .map((x) => x.f);
      hits.push({ slug: d.page.slug, title: d.page.title, type: d.page.type, score: Math.round(score * 1000) / 1000, summary: d.page.summary, matched_facts: matched });
    }
    return hits.sort((a, c) => c.score - a.score).slice(0, opts.limit ?? 10);
  }
}

/** Edit distance with swaps of two neighbours counted as one, stopping early past `max`. */
export function editDistance(a: string, b: string, max = 2): number {
  const rows: number[][] = [];
  for (let i = 0; i <= a.length; i++) {
    rows.push([i]);
    let low = i;
    for (let j = 1; j <= b.length; j++) {
      if (i === 0) {
        rows[0]![j] = j;
        continue;
      }
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let v = Math.min(rows[i - 1]![j]! + 1, rows[i]![j - 1]! + 1, rows[i - 1]![j - 1]! + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, rows[i - 2]![j - 2]! + 1);
      rows[i]![j] = v;
      if (v < low) low = v;
    }
    if (i > 0 && low > max) return max + 1;
  }
  return rows[a.length]![b.length]!;
}
