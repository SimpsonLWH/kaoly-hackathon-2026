import { describe, it, expect } from "vitest";
import path from "node:path";
import { pack, unpack } from "./pack";

process.env.KAOLY_INDEX_DIR = path.resolve(__dirname, "../../data/index");
const { loadIndex, findQuote, findIntervention, findStaff } = await import("./index");

describe("pack/unpack", () => {
  it("round-trips records and src refs", () => {
    const recs = [
      { id: "A", n: 1, src: { file: "f.csv", key: "A" } },
      { id: "B", n: 2, opt: "x", src: { file: "g.csv", key: "k:B", note: "n" } },
    ];
    expect(unpack(pack(recs))).toEqual(recs);
  });
});

describe("built index", () => {
  it("has DV26-01439 with cents and a source ref", () => {
    const q = findQuote("DV26-01439")!;
    expect(q.amount_cents).toBe(824209);
    expect(q.status).toBe("a_envoyer");
    expect(q.src).toEqual({ file: "commerce/devis.csv", key: "DV26-01439" });
    expect(findIntervention(q.intervention_id!)?.customer_id).toBe("CLI-21562");
  });
  it("includes both branches", () => {
    const inv = loadIndex("invoices");
    expect(inv.some((i) => i.branch === "lyon" && i.amount_ht_cents === 114000)).toBe(true);
    expect(loadIndex("interventions").some((i) => i.branch === "lyon")).toBe(true);
  });
  it("includes the Dec 1-5 2026 planned schedule", () => {
    const p = loadIndex("interventions_planned");
    expect(p.length).toBe(190);
    expect(p.every((r) => r.date >= "2026-12-01" && r.date <= "2026-12-05")).toBe(true);
  });
  it("drops personal contact fields", () => {
    const c = loadIndex("customers")[0] as unknown as Record<string, unknown>;
    expect(c.email).toBeUndefined();
    expect(c.telephone).toBeUndefined();
    expect((findStaff("E001") as unknown as Record<string, unknown>).email).toBeUndefined();
  });
});
