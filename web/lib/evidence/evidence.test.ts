import { describe, expect, it } from "vitest";
import { parseCsv, toCents, toIsoDate, daysBetween, median } from "./parse";
import { computeDv2601439, computeOverdue, computeParts, computeScenario, computeSixDays, labourCents } from "./facts";
import { buildWorkTypeBaseline, intakeFromDevisRow, rankQuoteRisk } from "./risk";
import { getManifest } from "./manifest";

const devisHeader = "devis_id,agence,client_ref,date_demande,date_envoi,origine,objet,montant_ht,statut,date_reponse,redige_par,intervention_liee";

describe("parse", () => {
  it("parses Lyon semicolon CSV with BOM and quoted fields", () => {
    const rows = parseCsv('﻿A;B\n"x;y";"1 140,00"\r\nz;"he said ""hi"""\n', ";");
    expect(rows).toEqual([{ A: "x;y", B: "1 140,00" }, { A: "z", B: 'he said "hi"' }]);
  });
  it("converts money to integer cents without float error", () => {
    expect(toCents("8242.09")).toBe(824209);
    expect(toCents("1 140,00")).toBe(114000);
    expect(toCents("1 368,5")).toBe(136850);
    expect(toCents("320.0")).toBe(32000);
    expect(toCents("1600")).toBe(160000);
    expect(toCents("")).toBeNull();
  });
  it("normalizes French and ISO dates, 4-digit year before 2-digit", () => {
    expect(toIsoDate("15/01/25")).toBe("2025-01-15");
    expect(toIsoDate("15/01/2025")).toBe("2025-01-15");
    expect(toIsoDate("2026-10-02 08:19")).toBe("2026-10-02");
    expect(daysBetween("2026-10-02", "2026-12-19")).toBe(78);
    expect(median([3, 1, 2, 10])).toBe(2.5);
  });
  it("bills labour per started half-hour with 1 h minimum", () => {
    expect(labourCents(10, 9200)).toBe(9200);
    expect(labourCents(61, 9200)).toBe(13800);
    expect(labourCents(90, 9200)).toBe(13800);
  });
});

describe("facts on small fixtures", () => {
  const devis = parseCsv(
    [
      devisHeader,
      "DV26-01439,Gennevilliers,CLI-21562,2026-10-02,,intervention,Remplacement armoire réfrigérée,8242.09,a_envoyer,,E021,INT-IDF-2026-15304",
      "Q2,Vénissieux,411LY1,2026-02-01,2026-02-07,entrant,Réparation lourde,1000.00,accepte,2026-02-10,E1,",
      "Q3,Gennevilliers,CLI-2,2026-03-01,2026-03-11,entrant,Réparation lourde,1000.01,refuse,,E1,",
      "Q4,Gennevilliers,CLI-3,2025-12-20,2025-12-21,entrant,Réparation lourde,500,refuse,,E1,",
    ].join("\n"),
  );
  it("six_days computes the median over sent rows only", () => {
    const f = computeSixDays({ devis });
    expect(f.value).toBe(6);
    expect(f.sample_size).toBe(3);
  });
  it("scenario uses Jan-Nov 2026 sent value and keeps the exact decimal", () => {
    const f = computeScenario({ devis });
    expect(f.details.base_sent_value_cents).toBe(200001);
    expect(f.exact).toBe("100.0005 EUR");
  });
  it("dv26_01439 flags mismatches instead of passing", () => {
    const f = computeDv2601439({ devis });
    expect(f.details.days_unsent_as_of).toBe(78);
    expect(f.status).toBe("not_reproduced"); // only 1 a_envoyer in the fixture, not 34
    expect(f.status_note).toContain("a_envoyer_count_34");
  });
  it("overdue sums unpaid TTC with due date before the snapshot across both branches", () => {
    const facturesIdf = parseCsv("numero,montant_ttc,date_echeance,date_reglement,nb_relances\nA,120.0,2026-11-30,,0\nB,99.99,2026-12-01,,0\nC,50,2026-01-01,2026-02-01,1\n");
    const facturesLyon = parseCsv("﻿N° pièce;Total TTC;Echéance;Réglée le;Relances\nL1;1 368,00;15/01/25;;\nL2;10,00;15/01/2025;20/01/2025;\n", ";");
    const f = computeOverdue({ facturesIdf, facturesLyon });
    expect(f.value).toBe(12000 + 136800);
    expect(f.sample_size).toBe(2);
  });
  it("parts matching is quantity-aware per branch warehouse", () => {
    const planifiees = parseCsv("planif_id,agence,statut,piece_attendue,technicien\nP1,Gennevilliers,en_attente_piece,R1,E1\nP2,Gennevilliers,en_attente_piece,R1,E2\nP3,Vénissieux,en_attente_piece,R1,E3\nP4,Gennevilliers,planifiee,R1,E4\n");
    const stockMagasins = parseCsv("ref,stock_gennevilliers,stock_venissieux\nR1,1,0\n");
    const f = computeParts({ planifiees, stockMagasins, stockVehicules: [] });
    expect(f.value).toBe(3);
    expect(f.details.in_branch_warehouse_qty_aware).toBe(1);
    expect(f.status).toBe("not_reproduced");
  });
});

describe("rankQuoteRisk", () => {
  const history = parseCsv(
    [
      devisHeader,
      "H1,G,C,2026-01-01,2026-01-20,entrant,Slow,1,accepte,,E,",
      "H2,G,C,2026-01-02,2026-01-25,entrant,Slow,1,accepte,,E,",
      "H3,G,C,2026-01-01,2026-01-02,entrant,Fast,1,accepte,,E,",
      "H4,G,C,2026-01-02,2026-01-03,entrant,Fast,1,accepte,,E,",
      "H5,G,C,2026-05-30,2026-06-20,entrant,Fast,1,accepte,,E,", // too recent at asOf: excluded
    ].join("\n"),
  );
  it("ranks slow work types first and is deterministic", () => {
    const b = buildWorkTypeBaseline(history, "2026-06-01");
    expect(b.eligible).toBe(4);
    const open = [
      { id: "A", branch: "G", work_type: "Fast", origin: "entrant", requested_at: "2026-05-01", linked_visit: false },
      { id: "B", branch: "G", work_type: "Slow", origin: "entrant", requested_at: "2026-05-02", linked_visit: false },
      { id: "C", branch: "G", work_type: "Unknown", origin: "entrant", requested_at: "2026-05-03", linked_visit: false },
    ];
    const r1 = rankQuoteRisk(open, b);
    expect(r1.map((r) => r.id)).toEqual(["B", "C", "A"]);
    expect(rankQuoteRisk([...open].reverse(), b)).toEqual(r1);
  });
  it("does not leak sends that happen after asOf", () => {
    const changed = history.map((r) => (r.devis_id === "H5" ? { ...r, date_envoi: "2026-05-31" } : r));
    const later = history.map((r) => (r.devis_id === "H1" ? { ...r, date_envoi: "2026-07-01" } : r));
    expect(buildWorkTypeBaseline(changed, "2026-06-01")).toEqual(buildWorkTypeBaseline(history, "2026-06-01"));
    // H1 was sent 2026-01-20 (late either way); moving its send past asOf keeps it late.
    expect(buildWorkTypeBaseline(later, "2026-06-01").by_work_type.Slow.late).toBe(2);
  });
  it("intake view drops price, status and send date", () => {
    const q = intakeFromDevisRow(history[0]) as unknown as Record<string, unknown>;
    expect(Object.keys(q).sort()).toEqual(["branch", "id", "linked_visit", "origin", "requested_at", "work_type"]);
  });
});

describe("committed manifest", () => {
  it("contains all seven fact ids with sources, caveat and integer money", () => {
    const m = getManifest();
    expect(m.facts.map((f) => f.id).sort()).toEqual(["a_envoyer_34", "dv26_01439", "overdue_1_94m", "parts_43_15", "scenario_1_32m", "six_days", "unbilled_63k", "visits_547", "within_2_days"]);
    for (const f of m.facts) {
      expect(f.sources.length).toBeGreaterThan(0);
      expect(f.caveat.length).toBeGreaterThan(0);
      if (f.unit === "eur_cents") expect(Number.isInteger(f.value)).toBe(true);
    }
  });
});
