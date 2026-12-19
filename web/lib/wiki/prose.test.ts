import { describe, expect, it } from "vitest";
import { getIndex } from "./index";
import { checkProse, grantedNumbers, headlineKey, numbersIn, plainTitle, ungroundedNumbers } from "./prose";
import type { WikiPage } from "./types";

const page: WikiPage = {
  slug: "source-quotes",
  type: "source",
  title: "Quotes export (Sellsy, devis.csv)",
  summary: "Quotes.",
  tags: [],
  employees: [],
  related: [],
  facts: [
    { id: "a", text: "devis.csv holds 4864 rows.", sources: [{ file: "commerce/devis.csv", key: "rows:all" }] },
    { id: "b", text: "sans_reponse 1979 (40.7%). Value €250,167 HT. Revenue (€k): 12,210.", sources: [{ file: "commerce/devis.csv", key: "col:statut" }] },
  ],
};
const ids = new Map([["F1", "a"], ["F2", "b"]]);

describe("prose checks", () => {
  it("reads numbers with separators and multipliers", () => {
    expect(numbersIn("about 4,900 quotes, €1.3M and €250k")).toEqual([4900, 1.3e6, 250000]);
  });
  it("accepts roundings and shares, rejects new numbers", () => {
    const g = grantedNumbers(page);
    expect(ungroundedNumbers("About 4 in 10 quotes get no answer", g)).toEqual([]);
    expect(ungroundedNumbers("about 4,900 quotes worth €250k, revenue €12.2M", g)).toEqual([]);
    expect(ungroundedNumbers("€900k lost", g)).toEqual([900000]);
    expect(ungroundedNumbers("9 in 10 quotes", g)).toHaveLength(1);
  });
  it("rejects jargon, long lines and unknown citations", () => {
    const ok = {
      title: "Quotes (Paris + Lyon)",
      headline: "Four in ten quotes never get an answer.",
      bullets: [
        { text: "About 4,900 quotes in two years.", cites: ["F1"] },
        { text: "About 4 in 10 get no answer.", cites: ["F2"] },
      ],
      why: "Unanswered quotes are lost work.",
    };
    expect(checkProse(ok, page, ids)).toEqual([]);
    expect(checkProse(ok, page, ids, new Set([headlineKey(ok.headline!)])).join()).toMatch(/first 4 words match/);
    expect(checkProse({ ...ok, bullets: [ok.bullets[0]!, ok.bullets[0]!] }, page, ids).join()).toMatch(/say the same thing/);
    expect(checkProse({ ...ok, bullets: [{ text: "sans_reponse is 1979", cites: ["F9"] }, ok.bullets[0]!] }, page, ids).join()).toMatch(/technical words.*unknown citation F9/);
  });
  it("makes plain titles", () => {
    expect(plainTitle("Quotes export (Sellsy, devis.csv)")).toBe("Quotes");
  });
  it("every page with prose cites only its own facts", () => {
    for (const p of getIndex().pages) {
      if (!p.prose) continue;
      const own = new Set(p.facts.map((f) => f.id));
      for (const b of [...p.prose.bullets, ...(p.prose.said ? [p.prose.said] : []), ...(p.prose.data ? [p.prose.data] : [])])
        for (const id of b.facts) expect(own.has(id)).toBe(true);
    }
  });
});
