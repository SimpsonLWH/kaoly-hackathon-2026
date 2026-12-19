import { describe, expect, it } from "vitest";
import { askWiki } from "./ask";
import { employeeKnowledge, getIndex, getPage, listPages, searchWiki } from "./index";
import { parseCsv, toCents, toIsoDate, toMinutes } from "./parse";
import { tokenize } from "./search";
import fs from "node:fs";
import path from "node:path";

describe("parse", () => {
  it("handles Lyon semicolons, BOM, quotes and French decimals", () => {
    const rows = parseCsv('﻿A;B\n"x;y";"1 140,00"\n', ";");
    expect(rows).toEqual([{ A: "x;y", B: "1 140,00" }]);
    expect(toCents("1 140,00")).toBe(114000);
    expect(toCents("1018.5")).toBe(101850);
    expect(toCents("")).toBeNull();
  });
  it("parses mixed dates and durations", () => {
    expect(toIsoDate("19/01/2026")).toBe("2026-01-19");
    expect(toIsoDate("02/12/24")).toBe("2024-12-02");
    expect(toIsoDate("2026-12-01 08:19")).toBe("2026-12-01");
    expect(toMinutes("1h16")).toBe(76);
    expect(toMinutes("58")).toBe(58);
  });
});

describe("index", () => {
  const ix = getIndex();
  it("covers every raw source and all 28 English memos/interviews", () => {
    const tags = new Set(ix.pages.flatMap((p) => p.tags));
    for (const f of ["commerce/devis.csv", "finance/factures_lyon_ebp.csv", "messagerie/courriels.jsonl", "telephonie/appels_aircall.csv", "rh/planning_techniciens.csv"]) expect(tags.has(f)).toBe(true);
    expect(listPages({ type: "source" })).toHaveLength(20);
    expect(listPages({ type: "document" })).toHaveLength(13);
    expect(listPages({ type: "interview" })).toHaveLength(15);
  });
  it("every fact has at least one SourceRef with file and key", () => {
    for (const p of ix.pages) for (const f of p.facts) {
      expect(f.sources.length).toBeGreaterThan(0);
      for (const s of f.sources) expect(s.file && s.key).toBeTruthy();
    }
  });
  it("contradictions cite both sides", () => {
    const cs = ix.pages.filter((p) => p.type === "contradiction");
    expect(cs.length).toBeGreaterThanOrEqual(10);
    for (const c of cs) {
      expect(c.contradiction!.claim_sources.length).toBeGreaterThan(0);
      expect(c.contradiction!.finding_sources.length).toBeGreaterThan(0);
    }
  });
  it("contains no phone numbers or personal email addresses and stays under 5MB", () => {
    const json = JSON.stringify(ix);
    expect(json.length).toBeLessThan(5 * 1024 * 1024);
    expect(json).not.toMatch(/\b0\d(?: \d\d){4}\b/);
    const emails = json.match(/[\w.+-]+@[\w-]+\.[\w.]+/g) ?? [];
    for (const e of emails) expect(e).toMatch(/^(sav|sav-lyon|devis|compta|achats|contrats|direction)@brevane-fc\.fr$/);
  });
  it("money values in cents are integers", () => {
    for (const p of ix.pages) for (const f of p.facts) if (f.unit === "cents") expect(Number.isInteger(f.value)).toBe(true);
  });
  it("source row counts match the raw files", () => {
    const root = path.resolve(__dirname, "../../..");
    const lines = fs.readFileSync(path.join(root, "data/stock/catalogue_pieces.csv"), "utf8").trim().split("\n").length - 1;
    expect(getPage("source-parts-catalogue")!.facts[0].value).toBe(lines);
  });
});

describe("employees", () => {
  it("scopes knowledge per AI employee", () => {
    const tom = employeeKnowledge("emp_tom_01")!;
    const slugs = tom.pages.map((p) => p.slug);
    expect(slugs).toEqual(expect.arrayContaining(["topic-quotes", "topic-quote-delays", "topic-rates", "topic-price-list"]));
    expect(slugs).not.toContain("topic-double-bookings");
    expect(employeeKnowledge("emp_billing_01")!.pages.map((p) => p.slug)).toEqual(expect.arrayContaining(["topic-invoices", "topic-contracts", "topic-unbilled-work", "topic-overdue"]));
    expect(employeeKnowledge("emp_dispatch_01")!.pages.map((p) => p.slug)).toEqual(expect.arrayContaining(["topic-planning", "topic-technicians", "topic-double-bookings"]));
    expect(employeeKnowledge("emp_parts_01")!.pages.map((p) => p.slug)).toEqual(expect.arrayContaining(["topic-stock", "topic-parts-aliases", "topic-blocked-jobs"]));
    expect(employeeKnowledge("nobody")).toBeNull();
  });
});

describe("search", () => {
  it("tokenizes accents and part refs", () => {
    expect(tokenize("Électrovanne COMP-POL-100")).toEqual(expect.arrayContaining(["electrovanne", "comp-pol-100"]));
  });
  it("ranks the obvious page first", () => {
    expect(searchWiki("double booking technician slot")[0].slug).toBe("topic-double-bookings");
    expect(searchWiki("overdue invoices receivables")[0].slug).toBe("topic-overdue");
    expect(searchWiki("quote delay 48 hours").map((h) => h.slug).slice(0, 3)).toContain("topic-quote-delays");
    expect(searchWiki("warranty claims", { employee: "emp_tom_01" }).every((h) => getPage(h.slug)!.employees.includes("emp_tom_01"))).toBe(true);
  });
});

describe("ask", () => {
  it("falls back to retrieval without an API key", async () => {
    delete process.env.ANTHROPIC_API_KEY;
    const a = await askWiki("How many quotes are waiting?");
    expect(a.mode).toBe("retrieval_only");
    expect(a.pages.length).toBeGreaterThan(0);
  });
  it("keeps only citations that exist in retrieved pages", async () => {
    process.env.ANTHROPIC_API_KEY = "test";
    const hit = searchWiki("overdue invoices")[0];
    const realId = getPage(hit.slug)!.facts[0].id;
    const fakeFetch = (async () => new Response(JSON.stringify({ content: [{ type: "text", text: `Answer [${realId}] and [made-up#999].` }] }), { status: 200 })) as typeof fetch;
    const a = await askWiki("overdue invoices", { fetchImpl: fakeFetch });
    delete process.env.ANTHROPIC_API_KEY;
    expect(a.mode).toBe("llm");
    expect(a.citations.map((c) => c.fact_id)).toEqual([realId]);
  });
});
