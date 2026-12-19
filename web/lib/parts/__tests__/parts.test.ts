import { describe, expect, it } from "vitest";
import path from "node:path";
import { parseCsv, parseNumber } from "../csv";
import { detectAwaitingParts, joinToStock, normalizeRef, summarize, FILES } from "../match";

process.env.KAOLY_DATA_DIR ??= path.resolve(__dirname, "../../../../data");
const { loadTables } = await import("../data");

describe("csv", () => {
  it("parses Lyon semicolon + BOM and French decimals", () => {
    const rows = parseCsv("﻿N° bon;Montant;Obs\r\nLY-1;12,50;\"a; b\"\r\n");
    expect(rows).toEqual([{ "N° bon": "LY-1", Montant: "12,50", Obs: "a; b" }]);
    expect(parseNumber(rows[0].Montant)).toBe(12.5);
    expect(parseNumber("1 234,5")).toBe(1234.5);
    expect(parseNumber("")).toBeNull();
  });
  it("parses Paris comma CSV with quoted commas", () => {
    expect(parseCsv('a,b\n1,"x, y"\n')).toEqual([{ a: "1", b: "x, y" }]);
  });
  it("normalises part refs", () => {
    expect(normalizeRef(" comp–pol 100 ")).toBe("COMP-POL-100");
    expect(normalizeRef("REGUL_KAL_100")).toBe("REGUL-KAL-100");
  });
});

describe("parts on real export", () => {
  const t = loadTables();
  it("finds 43 awaiting-part jobs, each cited to its planned row", () => {
    const jobs = detectAwaitingParts(t.planned);
    expect(jobs).toHaveLength(43);
    for (const j of jobs) expect(j.source).toMatchObject({ file: FILES.planned, key: j.planif_id });
  });
  it("reproduces 15 in-branch stock matches with quantity evidence", () => {
    const s = summarize(t.planned, t);
    expect(s.awaiting_count).toBe(43);
    expect(s.in_branch_stock_count).toBe(15);
    expect(s.window).toEqual({ from: "2026-12-01", to: "2026-12-05" });
    for (const m of s.matches.filter((x) => x.status === "in_branch_stock")) {
      expect(m.warehouse_qty! - m.demand_before).toBeGreaterThanOrEqual(1);
      expect(m.sources.some((r) => r.file === FILES.warehouse)).toBe(true);
    }
  });
  it("downgrades to candidate when earlier jobs used the quantity", () => {
    const planned = [1, 2].map((i) => ({
      planif_id: `P${i}`, date_prevue: "2026-12-01", creneau_prevu: `0${i}:00`, agence: "Gennevilliers",
      technicien: "E1", statut: "en_attente_piece", piece_attendue: "X-1", priorite: "P1", intervention_origine: "", client_ref: "",
    }));
    const m = joinToStock(detectAwaitingParts(planned), {
      catalogue: [{ ref: "X-1", libelle: "x" }],
      warehouse: [{ ref: "X-1", stock_gennevilliers: "1", stock_venissieux: "0" }],
      vans: [],
    });
    expect(m.map((x) => x.status)).toEqual(["in_branch_stock", "candidate_needs_verification"]);
  });
});
