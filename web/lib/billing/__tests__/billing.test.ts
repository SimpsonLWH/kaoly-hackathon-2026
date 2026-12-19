import { describe, expect, it } from "vitest";
import { amountToCents, parseCsv, toIsoDate, durationToMinutes } from "../parse";
import { normalize, type RawTables } from "../rows";
import { analyzeBilling } from "../detect";
import { approve, reject, ledgerTotals, listItems, trace, KEYS } from "../service";
import { createMemoryStore } from "../memoryStore";
import type { LedgerEvent, FeedEvent } from "../../contract";

const idfVisits = `intervention_id,date_demande,canal,client_ref,equipement_id,type,priorite,symptome_client,technicien,debut_intervention,trajet_min,duree_sur_site_min,statut,resultat,code_panne,compte_rendu,rapport,contrat_id,intervention_origine,nb_equipements
INT-IDF-2026-00001,2026-03-01 08:00,telephone,CLI-1,EQ-1,depannage,P2,x,E1,2026-03-02 09:00,20,70,terminee,resolu,F,"a, b",app,,,1
INT-IDF-2026-00001,2026-03-01 08:00,telephone,CLI-1,EQ-1,depannage,P2,x,E1,2026-03-02 09:00,20,70,terminee,resolu,F,"a, b",app,,,1
INT-IDF-2026-00002,2026-03-01 08:00,telephone,CLI-2,EQ-2,depannage,P2,x,E1,2026-03-02 09:00,20,70,terminee,resolu,F,ok,app,,,1
INT-IDF-2026-00003,2026-03-01 08:00,telephone,CLI-3,EQ-3,depannage,P2,x,E1,2026-03-02 09:00,20,70,terminee,resolu,F,ok,app,,,1
INT-IDF-2026-00004,2026-03-01 08:00,telephone,CLI-4,EQ-4,depannage,P2,x,E1,2026-03-02 09:00,20,70,terminee,resolu,F,ok,app,,,1
`;
const lyonVisits = `﻿N° bon;Date demande;Canal;Code client;Client;Matériel;Type;Prio;Panne signalée;Tech;Date interv;Durée;Etat;Résultat;Observations;Saisi le
LY26-0001;01/03/2026 08:43;MAIL;411LY1;;le frigo;RETOUR;P1;x;RMA;02/03/26;0h34;TERMINEE;resolu;remplacé (FLUID-UNI-100). OK.;12/03/2026
LY26-0002;01/03/2026 08:43;MAIL;411LY2;;le frigo;DEP;P1;x;RMA;02/03/26;0h34;CLIENT ABSENT;;rien;12/03/2026
`;
const factIdf = `numero,date_facture,client_ref,client_libelle,nature,intervention_id,contrat_id,montant_ht,tva,montant_ttc,date_echeance,date_reglement,nb_relances
FA1,2026-03-10,CLI-2,,intervention,INT-IDF-2026-00002,,200.0,40.0,240.0,2026-04-10,2026-04-01,0
FA2,2026-03-20,CLI-3,,intervention,,,150.0,30.0,180.0,2026-04-20,2026-04-15,0
FA3,2026-05-01,CLI-9,,intervention,,,100.0,20.0,120.0,2026-06-01,,3
`;
const factLyon = `﻿N° pièce;Date;Code client;Nature;Réf. bon;Total HT;Total TTC;Echéance;Réglée le;Relances
LY-F1;01/06/2026;411LY5;INTERVENTION;;1 140,00;1 368,00;01/07/26;;
`;
const contrats = `contrat_id,client_ref,formule,date_debut,reconduction,prix_annuel_ht,nb_equipements,date_fin,statut,dernier_renouvellement
CT-IDF-0004,CLI-4,Premium,2024-08-01,expresse,2550,6,,actif,
`;
const parc = `equipement_id,client_ref,agence,type,marque,modele,numero_serie,date_mise_en_service,vendu_par_brevane,fluide,charge_kg,contrat_id,dernier_controle_etancheite,localisation
EQ-4,CLI-4,G,t,m,m,s,2010-01-01,non,R,1,CT-IDF-0004,,c
`;
const pieces = `intervention_id,ref_piece,quantite,origine
INT-IDF-2026-00001,CONDO-UNI-135,1,magasin
`;
const catalogue = `ref,libelle,famille,marque,prix_achat_ht,prix_vente_ht
CONDO-UNI-135,Condo,CONDO,Uni,10.00,25.50
FLUID-UNI-100,Fluide,FLUID,Uni,10.00,40.00
`;

function fixture() {
  const raw: RawTables = {
    interventions_idf: parseCsv(idfVisits, ","), interventions_lyon: parseCsv(lyonVisits, ";"),
    pieces_utilisees: parseCsv(pieces, ","), factures_idf: parseCsv(factIdf, ","), factures_lyon: parseCsv(factLyon, ";"),
    contrats: parseCsv(contrats, ","), parc: parseCsv(parc, ","), catalogue: parseCsv(catalogue, ","),
  };
  const n = normalize(raw);
  return { n, a: analyzeBilling(n) };
}

describe("parsing", () => {
  it("handles French amounts, dates and durations", () => {
    expect(amountToCents("1 140,00")).toBe(114000);
    expect(amountToCents("320.0")).toBe(32000);
    expect(amountToCents("8242.09")).toBe(824209);
    expect(amountToCents("")).toBeNull();
    expect(toIsoDate("02/12/24")).toBe("2024-12-02");
    expect(toIsoDate("06/07/2026")).toBe("2026-07-06");
    expect(toIsoDate("2024-12-01 08:19")).toBe("2024-12-01");
    expect(durationToMinutes("1h16")).toBe(76);
  });
});

describe("candidate detection", () => {
  it("dedupes duplicate visit rows and flags one candidate per visit", () => {
    const { a, n } = fixture();
    expect(n.duplicate_visit_rows).toBe(1);
    const ids = a.candidates.map((c) => c.visit_id);
    expect(ids.filter((x) => x === "INT-IDF-2026-00001")).toHaveLength(1);
    const c1 = a.candidates.find((c) => c.visit_id === "INT-IDF-2026-00001")!;
    // travel 79 + labour 1.5 h at 92 (70 min -> 3 half hours) + part 25.50
    expect(c1.amount_cents).toBe(7900 + 13800 + 2550);
    expect(c1.bucket).toBe("older");
  });
  it("excludes billed, offset and fully covered visits", () => {
    const { a } = fixture();
    const ids = a.candidates.map((c) => c.visit_id);
    expect(ids).not.toContain("INT-IDF-2026-00002"); // exact invoice
    expect(ids).not.toContain("INT-IDF-2026-00003"); // offset by FA2
    expect(ids).not.toContain("INT-IDF-2026-00004"); // Premium via parc
    expect(a.offsets.map((o) => o.invoice_id)).toEqual(["FA2"]);
  });
  it("applies Lyon return and absence rules", () => {
    const { a } = fixture();
    const ret = a.candidates.find((c) => c.visit_id === "LY26-0001")!;
    expect(ret.amount_cents).toBe(8600 + 4000); // labour 1 h minimum + part, no travel on a return
    const abs = a.candidates.find((c) => c.visit_id === "LY26-0002")!;
    expect(abs.amount_cents).toBe(6900);
  });
  it("keeps already-billed overdue as a separate category", () => {
    const { a } = fixture();
    expect(a.overdue.map((o) => o.invoice_id).sort()).toEqual(["FA3", "LY-F1"]);
    expect(a.totals.overdue_ttc_cents).toBe(12000 + 136800);
    expect(a.candidates.some((c) => c.id.startsWith("od_"))).toBe(false);
  });
});

describe("approval", () => {
  it("decisions are per session; the global ledger counts each item once", async () => {
    const { a } = fixture();
    const store = createMemoryStore();
    const r1 = await approve(store, a, "appr_bc_INT-IDF-2026-00001", { session_id: "s1", now: "2026-12-19T10:00:00Z" });
    const r1b = await approve(store, a, "appr_bc_INT-IDF-2026-00001", { session_id: "s1", now: "2026-12-19T10:00:01Z" });
    const r2 = await approve(store, a, "appr_bc_INT-IDF-2026-00001", { session_id: "s2", now: "2026-12-19T10:00:02Z" });
    expect(r1.ok && r1b.ok && r2.ok).toBe(true);
    expect(r1.already).toBe(false);
    expect(r1b.already).toBe(true);
    expect(r2.already).toBe(false);
    expect(r2.ledger_written).toBe(false);
    const ledger = await store.range<LedgerEvent>(KEYS.LEDGER, 0, -1);
    expect(ledger).toHaveLength(1);
    expect(ledger[0].category).toBe("billable_candidate");
    expect(await ledgerTotals(store)).toEqual({ billable_candidate: 24250, overdue_cash: 0, cash_collected_cents: 0 });
    expect((await ledgerTotals(store, "s1")).session).toEqual({ billable_candidate: 24250, overdue_cash: 0 });
    expect((await ledgerTotals(store, "s2")).session).toEqual({ billable_candidate: 24250, overdue_cash: 0 });
    expect((await ledgerTotals(store, "s3")).session).toEqual({ billable_candidate: 0, overdue_cash: 0 });
    expect(await store.range(KEYS.handoffsTo("emp_tom_01"), 0, -1)).toHaveLength(1);
    expect(r1.handoff?.kind).toBe("cash_risk_note");
    const feed = await store.range<FeedEvent>(KEYS.feedSession("s1"), 0, -1);
    expect(feed.map((f) => f.kind)).toEqual(["approved", "invoice_drafted", "handoff"]);
    expect(feed.every((f) => typeof f.simulated === "boolean" && f.mode)).toBe(true);
    expect((await store.range<FeedEvent>(KEYS.feedSession("s2"), 0, -1)).map((f) => f.kind)).toEqual(["approved", "invoice_drafted", "handoff"]);
    // Another visitor still sees the card pending.
    const s3 = await listItems(store, a, { session_id: "s3" });
    expect(s3.items.find((i) => i.row.id === "bc_INT-IDF-2026-00001")!.item.state).toBe("pending");
    const s1 = await listItems(store, a, { session_id: "s1" });
    expect(s1.items.find((i) => i.row.id === "bc_INT-IDF-2026-00001")!.item.state).toBe("approved");
  });
  it("refuses a decision without a session", async () => {
    const { a } = fixture();
    const store = createMemoryStore();
    expect((await approve(store, a, "od_FA3")).status).toBe(401);
    expect((await reject(store, a, "od_FA3", { session_id: null })).status).toBe(401);
    expect(await store.range(KEYS.LEDGER, 0, -1)).toHaveLength(0);
  });
  it("concurrent approves still write once", async () => {
    const { a } = fixture();
    const store = createMemoryStore();
    await Promise.all(["s1", "s1", "s2"].map((sid) => approve(store, a, "od_FA3", { session_id: sid })));
    const ledger = await store.range<LedgerEvent>(KEYS.LEDGER, 0, -1);
    expect(ledger).toHaveLength(1);
    expect(ledger[0].category).toBe("overdue_cash");
    expect(ledger[0].amount_cents).toBe(12000);
    expect((await ledgerTotals(store)).overdue_cash).toBe(12000);
  });
  it("reject blocks a later approve in the same session only", async () => {
    const { a } = fixture();
    const store = createMemoryStore();
    expect((await reject(store, a, "bc_LY26-0002", { session_id: "s1", reason: "billed by hand" })).ok).toBe(true);
    const r = await approve(store, a, "bc_LY26-0002", { session_id: "s1" });
    expect(r.status).toBe(409);
    expect(await store.range(KEYS.LEDGER, 0, -1)).toHaveLength(0);
    const list = await listItems(store, a, { session_id: "s1" });
    expect(list.items.find((i) => i.row.id === "bc_LY26-0002")!.item.state).toBe("rejected");
    expect((await approve(store, a, "bc_LY26-0002", { session_id: "s2" })).ok).toBe(true);
  });
  it("returns 404 for unknown ids", async () => {
    const { a } = fixture();
    expect((await approve(createMemoryStore(), a, "nope", { session_id: "s1" })).status).toBe(404);
  });
});

describe("trace", () => {
  it("traces visit -> contract -> invoice", () => {
    const { a, n } = fixture();
    expect(trace(a, n, "INT-IDF-2026-00002").status).toBe("billed");
    expect(trace(a, n, "INT-IDF-2026-00003").status).toBe("offset");
    const t4 = trace(a, n, "INT-IDF-2026-00004");
    expect(t4.status).toBe("not_billable");
    expect(t4.contract?.key).toBe("CT-IDF-0004");
    expect(trace(a, n, "bc_INT-IDF-2026-00001").status).toBe("candidate_unbilled");
  });
});
