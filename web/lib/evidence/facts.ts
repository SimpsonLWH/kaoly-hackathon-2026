// Pure fact computations. Each function takes raw rows and returns one EvidenceFact.
// No hand-typed outcomes: every value below is derived from the rows passed in.
import type { RawData } from "./raw";
import type { EvidenceFact } from "./types";
import { daysBetween, median, toCents, toIsoDate, type Row } from "./parse";

export const SNAPSHOT_DATE = "2026-12-01"; // SCHEMA.json _meta.export_date
export const AS_OF = "2026-12-19"; // demo day, used for age of DV26-01439

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

// ---------- six_days ----------
export function computeSixDays(raw: Pick<RawData, "devis">): EvidenceFact {
  const sent = raw.devis.filter((r) => r.date_envoi !== "");
  const delays = sent.map((r) => daysBetween(toIsoDate(r.date_demande)!, toIsoDate(r.date_envoi)!));
  const byBranch: Record<string, number[]> = {};
  sent.forEach((r, i) => (byBranch[r.agence] ??= []).push(delays[i]));
  const med = median(delays);
  return {
    id: "six_days",
    title: "Median request-to-send time for sent quotes",
    value: med,
    unit: "days",
    details: {
      sent_quotes: sent.length,
      all_quotes: raw.devis.length,
      p25_days: quantile(delays, 0.25),
      p75_days: quantile(delays, 0.75),
      median_gennevilliers_days: median(byBranch["Gennevilliers"] ?? []),
      median_venissieux_days: median(byBranch["Vénissieux"] ?? []),
    },
    sources: [{ file: "commerce/devis.csv", columns: ["devis_id", "date_demande", "date_envoi", "agence"] }],
    method: "Rows with non-empty date_envoi. Delay = date_envoi - date_demande in whole calendar days. Median over all sent rows.",
    snapshot_date: SNAPSHOT_DATE,
    sample_size: sent.length,
    caveat: "Time from request to quote sent. Not time to customer acceptance and not a draft-ready SLA. Calendar days, not business days.",
    claimed: { value: 6, unit: "days", text: "6 days median request-to-send over 4,830 sent quotes" },
    status: med === 6 && sent.length === 4830 ? "reproduced" : "not_reproduced",
    status_note: `Median ${med} days over ${sent.length} sent quotes.`,
    citations: [{ file: "commerce/devis.csv", key: "date_envoi IS NOT NULL" }],
  };
}

function quantile(xs: number[], q: number): number {
  const s = [...xs].sort((a, b) => a - b);
  const pos = (s.length - 1) * q;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  return s[lo] + (s[hi] - s[lo]) * (pos - lo);
}

// ---------- scenario_1_32m ----------
export function computeScenario(raw: Pick<RawData, "devis">): EvidenceFact {
  const rows = raw.devis.filter((r) => r.date_envoi >= "2026-01-01" && r.date_envoi < "2026-12-01");
  const baseCents = sum(rows.map((r) => toCents(r.montant_ht)!));
  // +5 percentage points of conversion by quoted value = 5% of the sent value.
  const upliftCentsX100 = baseCents * 5; // cents * 100 (exact integer)
  const value = Math.round(upliftCentsX100 / 100);
  const exactEur = (upliftCentsX100 / 10000).toFixed(4);
  const claimedBase = 2_644_000_000;
  const reproducedHeadline = Math.round(value / 1_000_000) === 132; // €1.32M at 10k-euro precision
  return {
    id: "scenario_1_32m",
    title: "Scenario: +5 pp conversion on Jan-Nov 2026 sent quote value",
    value,
    unit: "eur_cents",
    vat_basis: "HT",
    exact: `${exactEur} EUR`,
    details: {
      base_sent_value_cents: baseCents,
      quotes_in_base: rows.length,
      uplift_pp: 5,
      accepted_value_rate_in_base: ratio(sum(rows.filter((r) => r.statut === "accepte").map((r) => toCents(r.montant_ht)!)), baseCents),
    },
    sources: [{ file: "commerce/devis.csv", columns: ["devis_id", "date_envoi", "montant_ht", "statut"] }],
    method: "Rows with date_envoi from 2026-01-01 to 2026-11-30 inclusive. Base = sum of montant_ht (HT). Scenario = base x 5%.",
    snapshot_date: SNAPSHOT_DATE,
    sample_size: rows.length,
    caveat: "Scenario math only. Additional accepted order value if conversion by value rose 5 points. Not profit, not cash, not causation, not a forecast. Do not add to other categories.",
    claimed: { value: 132_000_000, unit: "eur_cents", text: "~€1.32M on ~€26.44M Jan-Nov sent value" },
    status: reproducedHeadline ? "reproduced_with_difference" : "not_reproduced",
    status_note: `Headline €1.32M reproduces (exact ${exactEur} EUR). Base is €${(baseCents / 100).toFixed(2)}, which rounds to €26.40M, not the claimed ~€26.44M (difference ${((claimedBase - baseCents) / 100).toFixed(2)} EUR vs the rounded claim).`,
    citations: [{ file: "commerce/devis.csv", key: "date_envoi BETWEEN 2026-01-01 AND 2026-11-30" }],
  };
}

function ratio(a: number, b: number) {
  return b === 0 ? 0 : a / b;
}

// ---------- dv26_01439 ----------
export function computeDv2601439(raw: Pick<RawData, "devis">): EvidenceFact {
  const row = raw.devis.find((r) => r.devis_id === "DV26-01439");
  if (!row) throw new Error("DV26-01439 missing from commerce/devis.csv");
  const aEnvoyer = raw.devis.filter((r) => r.statut === "a_envoyer");
  const requested = toIsoDate(row.date_demande)!;
  const ageDays = daysBetween(requested, AS_OF);
  const value = toCents(row.montant_ht)!;
  const checks = {
    agence_gennevilliers: row.agence === "Gennevilliers",
    client_cli_21562: row.client_ref === "CLI-21562",
    requested_2026_10_02: requested === "2026-10-02",
    intervention_int_idf_2026_15304: row.intervention_liee === "INT-IDF-2026-15304",
    amount_824209_cents: value === 824209,
    statut_a_envoyer: row.statut === "a_envoyer",
    date_envoi_empty: row.date_envoi === "",
    age_78_days: ageDays === 78,
    a_envoyer_count_34: aEnvoyer.length === 34,
  };
  const allOk = Object.values(checks).every(Boolean);
  return {
    id: "dv26_01439",
    title: "DV26-01439: drafted quote never sent",
    value,
    unit: "eur_cents",
    vat_basis: "HT",
    details: {
      agence: row.agence,
      client_ref: row.client_ref,
      date_demande: requested,
      date_envoi: row.date_envoi || null,
      statut: row.statut,
      objet: row.objet,
      intervention_liee: row.intervention_liee,
      days_unsent_as_of: ageDays,
      a_envoyer_count: aEnvoyer.length,
      a_envoyer_total_cents: sum(aEnvoyer.map((r) => toCents(r.montant_ht)!)),
      ...Object.fromEntries(Object.entries(checks).map(([k, v]) => [`check_${k}`, v])),
    },
    sources: [{ file: "commerce/devis.csv", columns: ["devis_id", "agence", "client_ref", "date_demande", "date_envoi", "objet", "montant_ht", "statut", "intervention_liee"], keys: ["DV26-01439"] }],
    method: `Single row devis_id = DV26-01439. Age = ${AS_OF} - date_demande. Count of rows with statut = a_envoyer.`,
    snapshot_date: SNAPSHOT_DATE,
    as_of: AS_OF,
    sample_size: 1,
    caveat: "A drafted quote that was never sent. Not proven lost revenue. Age counts from request date to 19 December 2026, past the export date.",
    claimed: { value: 824209, unit: "eur_cents", text: "€8,242.09 HT, a_envoyer, 78 days as of 19 Dec, 34 a_envoyer quotes" },
    status: allOk ? "reproduced" : "not_reproduced",
    status_note: allOk ? "All row facts match." : `Mismatched checks: ${Object.entries(checks).filter(([, v]) => !v).map(([k]) => k).join(", ")}`,
    citations: [{ file: "commerce/devis.csv", key: "DV26-01439" }],
  };
}

// ---------- visits_547 ----------
export function computeVisits547(raw: Pick<RawData, "devis" | "interventionsIdf" | "interventionsLyon">): EvidenceFact {
  const linked = raw.devis.filter((r) => r.intervention_liee !== "");
  const visitIds = new Set<string>([
    ...raw.interventionsIdf.map((r) => r.intervention_id),
    ...raw.interventionsLyon.map((r) => r["N° bon"]),
  ]);
  const resolved = linked.filter((r) => visitIds.has(r.intervention_liee));
  const ok = linked.length === 547 && raw.devis.length === 4864;
  return {
    id: "visits_547",
    title: "Quotes linked to a technician visit",
    value: linked.length,
    unit: "count",
    details: {
      denominator_all_quotes: raw.devis.length,
      share: ratio(linked.length, raw.devis.length),
      linked_ids_found_in_visit_files: resolved.length,
      linked_by_origine_intervention: linked.filter((r) => r.origine === "intervention").length,
    },
    sources: [
      { file: "commerce/devis.csv", columns: ["devis_id", "intervention_liee", "origine"] },
      { file: "interventions/interventions_idf.csv", columns: ["intervention_id"] },
      { file: "interventions/interventions_lyon.csv", columns: ["N° bon"] },
    ],
    method: "Count devis rows with non-empty intervention_liee. Denominator = all devis rows. Join check: linked id exists in IDF intervention_id or Lyon N° bon.",
    snapshot_date: SNAPSHOT_DATE,
    sample_size: raw.devis.length,
    caveat: "Quote records linked to technician visits, not all inbound quote requests. Keep the denominator explicit.",
    claimed: { value: 547, unit: "count", text: "547 of 4,864 quotes linked to visits" },
    status: ok ? "reproduced" : "not_reproduced",
    status_note: `${linked.length} of ${raw.devis.length}; ${resolved.length} linked ids resolve to a visit row.`,
    citations: [{ file: "commerce/devis.csv", key: "intervention_liee IS NOT NULL" }],
  };
}

// ---------- overdue_1_94m ----------
export function computeOverdue(raw: Pick<RawData, "facturesIdf" | "facturesLyon">): EvidenceFact {
  const idf = raw.facturesIdf.filter((r) => r.date_reglement === "" && (toIsoDate(r.date_echeance) ?? "9999") < SNAPSHOT_DATE);
  const lyon = raw.facturesLyon.filter((r) => r["Réglée le"] === "" && (toIsoDate(r["Echéance"]) ?? "9999") < SNAPSHOT_DATE);
  const idfC = sum(idf.map((r) => toCents(r.montant_ttc)!));
  const lyonC = sum(lyon.map((r) => toCents(r["Total TTC"])!));
  const value = idfC + lyonC;
  const zeroReminders = idf.filter((r) => (r.nb_relances || "0") === "0").length + lyon.filter((r) => (r.Relances || "0") === "0").length;
  return {
    id: "overdue_1_94m",
    title: "Overdue invoices at export date (incl. VAT)",
    value,
    unit: "eur_cents",
    vat_basis: "TTC",
    details: {
      idf_cents: idfC,
      lyon_cents: lyonC,
      idf_invoices: idf.length,
      lyon_invoices: lyon.length,
      overdue_with_zero_reminders: zeroReminders,
    },
    sources: [
      { file: "finance/factures_idf_sage.csv", columns: ["numero", "montant_ttc", "date_echeance", "date_reglement", "nb_relances"] },
      { file: "finance/factures_lyon_ebp.csv", columns: ["N° pièce", "Total TTC", "Echéance", "Réglée le", "Relances"] },
    ],
    method: `Unpaid (blank paid date) and due date before ${SNAPSHOT_DATE}. Lyon due dates parsed from dd/mm/yy or dd/mm/yyyy; Lyon amounts from French decimals. Sum of TTC.`,
    snapshot_date: SNAPSHOT_DATE,
    sample_size: idf.length + lyon.length,
    caveat: "Already billed and overdue at export date. Distinct from candidate unbilled work: never add the two. Not verified collectible.",
    claimed: { value: 193_592_189, unit: "eur_cents", text: "~€1.94M (€1,935,921.89) incl. VAT" },
    status: value === 193_592_189 ? "reproduced" : "not_reproduced",
    status_note: `€${(value / 100).toFixed(2)} TTC over ${idf.length + lyon.length} invoices.`,
    citations: [
      { file: "finance/factures_idf_sage.csv", key: `date_reglement IS NULL AND date_echeance < ${SNAPSHOT_DATE}` },
      { file: "finance/factures_lyon_ebp.csv", key: `Réglée le IS NULL AND Echéance < ${SNAPSHOT_DATE}` },
    ],
  };
}

// ---------- parts_43_15 ----------
export function computeParts(raw: Pick<RawData, "planifiees" | "stockMagasins" | "stockVehicules">): EvidenceFact {
  const waiting = raw.planifiees.filter((r) => r.statut === "en_attente_piece");
  const stock = new Map(raw.stockMagasins.map((r) => [r.ref, r]));
  const col = (agence: string) => (agence === "Gennevilliers" ? "stock_gennevilliers" : "stock_venissieux");
  // Quantity-aware allocation: jobs in planif_id order draw from the branch warehouse quantity.
  const used = new Map<string, number>();
  const matches: string[] = [];
  const unknownRefs: string[] = [];
  let anyWarehouse = 0;
  let ownVan = 0;
  for (const r of [...waiting].sort((a, b) => a.planif_id.localeCompare(b.planif_id))) {
    const s = stock.get(r.piece_attendue);
    if (!s) {
      unknownRefs.push(r.planif_id);
      continue;
    }
    const k = `${r.piece_attendue}|${col(r.agence)}`;
    const have = parseInt(s[col(r.agence)] || "0", 10);
    const n = (used.get(k) ?? 0) + 1;
    if (have >= n) {
      used.set(k, n);
      matches.push(r.planif_id);
    }
    if (parseInt(s.stock_gennevilliers || "0", 10) + parseInt(s.stock_venissieux || "0", 10) > 0) anyWarehouse++;
    if (raw.stockVehicules.some((v) => v.technicien === r.technicien && v.ref === r.piece_attendue && parseInt(v.quantite || "0", 10) > 0)) ownVan++;
  }
  const reproduced15 = matches.length === 15;
  return {
    id: "parts_43_15",
    title: "Jobs awaiting parts, Dec 1-5, with the part in the branch warehouse",
    value: waiting.length,
    unit: "count",
    details: {
      awaiting_parts: waiting.length,
      in_branch_warehouse_qty_aware: matches.length,
      in_any_warehouse: anyWarehouse,
      in_assigned_tech_van: ownVan,
      part_ref_not_in_stock_table: unknownRefs.length,
      matched_planif_ids: matches.join(","),
    },
    sources: [
      { file: "interventions/interventions_planifiees.csv", columns: ["planif_id", "agence", "statut", "piece_attendue", "technicien"] },
      { file: "stock/stock_magasins.csv", columns: ["ref", "stock_gennevilliers", "stock_venissieux"] },
      { file: "stock/stock_vehicules.csv", columns: ["technicien", "ref", "quantite"] },
    ],
    method:
      "Jobs with statut = en_attente_piece. Exact join piece_attendue = stock_magasins.ref (no alias table exists in the data room; all 43 refs match exactly). Match = quantity at the job's branch warehouse (Gennevilliers or Vénissieux) covers this job after earlier jobs in planif_id order take their unit.",
    snapshot_date: SNAPSHOT_DATE,
    sample_size: waiting.length,
    caveat: "Warehouse quantities are a single export snapshot with no reservations or in-transit data. A match means the part is listed in stock at the branch, not that it is free to use.",
    claimed: { value: 43, unit: "count", text: "43 awaiting parts; 15 with the part in the building" },
    status: waiting.length === 43 && reproduced15 ? "reproduced" : waiting.length === 43 ? "reproduced_with_difference" : "not_reproduced",
    status_note: reproduced15
      ? `43 awaiting parts; 15 have the part in the branch warehouse (quantity-aware, exact ref).`
      : `43 awaiting parts; only ${matches.length} branch-warehouse matches reproduce. Do not show 15.`,
    citations: matches.map((id) => ({ file: "interventions/interventions_planifiees.csv", key: id })),
  };
}

// ---------- unbilled_63k ----------
// Rate card 2026 (data/documents/grille_tarifaire_2026.md), Ile-de-France, HT cents.
export const IDF_RATES = { travel: 7900, labourHour: 9200, leakCheck: 14500 };
const CUTOFF_DAYS = 42; // conditions_contrats_2026.md: report not invoiced six weeks after the call is never invoiced

/** Labour billed per half-hour started, one-hour minimum. Returns cents. */
export function labourCents(minutes: number, hourly: number): number {
  const halfHours = Math.max(2, Math.ceil(minutes / 30));
  return (halfHours * hourly) / 2;
}

export interface UnbilledCandidate {
  intervention_id: string;
  date: string;
  type: string;
  client_ref: string;
  value_cents: number;
}

export function findUnbilledCandidates(raw: Pick<RawData, "interventionsIdf" | "facturesIdf" | "parc" | "contrats" | "pieces" | "catalogue">) {
  const cutoff = new Date(Date.parse(`${SNAPSHOT_DATE}T00:00:00Z`) - CUTOFF_DAYS * 86_400_000).toISOString().slice(0, 10);
  const invoicedIds = new Set(raw.facturesIdf.map((r) => r.intervention_id).filter(Boolean));
  const parcContract = new Map(raw.parc.map((r) => [r.equipement_id, r.contrat_id]));
  const contractsByClient = new Map<string, Row[]>();
  for (const c of raw.contrats) (contractsByClient.get(c.client_ref) ?? contractsByClient.set(c.client_ref, []).get(c.client_ref)!).push(c);
  const sell = new Map(raw.catalogue.map((r) => [r.ref, toCents(r.prix_vente_ht) ?? 0]));
  const partsByVisit = new Map<string, number>();
  for (const p of raw.pieces) {
    const v = (sell.get(p.ref_piece) ?? 0) * (parseFloat(p.quantite) || 0);
    partsByVisit.set(p.intervention_id, (partsByVisit.get(p.intervention_id) ?? 0) + v);
  }
  // Blank-link intervention invoices per client: possible bills for the visit (offset).
  const blankByClient = new Map<string, string[]>();
  for (const f of raw.facturesIdf)
    if (!f.intervention_id && f.nature === "intervention" && f.client_ref)
      (blankByClient.get(f.client_ref) ?? blankByClient.set(f.client_ref, []).get(f.client_ref)!).push(toIsoDate(f.date_facture)!);

  const seen = new Set<string>();
  const dupIds = new Set<string>();
  for (const r of raw.interventionsIdf) (seen.has(r.intervention_id) ? dupIds.add(r.intervention_id) : seen.add(r.intervention_id));

  const steps = { completed_billable_type: 0, no_invoice_link: 0, out_of_contract: 0, no_blank_invoice_offset: 0, resolved_or_parts: 0, older_than_cutoff: 0, duplicate_id_dropped: 0 };
  const out: UnbilledCandidate[] = [];
  for (const r of raw.interventionsIdf) {
    if (r.statut !== "terminee" || !["depannage", "revisite", "controle_etancheite"].includes(r.type)) continue;
    steps.completed_billable_type++;
    if (invoicedIds.has(r.intervention_id)) continue;
    steps.no_invoice_link++;
    const date = toIsoDate(r.debut_intervention) ?? toIsoDate(r.date_demande)!;
    // Conservative coverage offset: drop if the visit, the machine or the client shows any contract active at that date.
    const pc = parcContract.get(r.equipement_id) ?? "";
    const clientActive = (contractsByClient.get(r.client_ref) ?? []).some((c) => c.date_debut <= date && (c.date_fin === "" || date <= c.date_fin));
    if (r.contrat_id !== "" || pc !== "" || clientActive) continue;
    steps.out_of_contract++;
    const blanks = blankByClient.get(r.client_ref) ?? [];
    if (blanks.some((d) => { const g = daysBetween(date, d); return g >= 0 && g <= 60; })) continue;
    steps.no_blank_invoice_offset++;
    if (r.resultat === "non_resolu") continue; // conservative: unresolved work may be disputed
    steps.resolved_or_parts++;
    if (date >= cutoff) continue; // older = past the six-week invoicing cut-off
    steps.older_than_cutoff++;
    if (dupIds.has(r.intervention_id)) { steps.duplicate_id_dropped++; continue; }
    const minutes = parseInt(r.duree_sur_site_min || "0", 10);
    const parts = Math.round(partsByVisit.get(r.intervention_id) ?? 0);
    let v = 0;
    if (r.type === "depannage") v = IDF_RATES.travel + labourCents(minutes, IDF_RATES.labourHour) + parts;
    else if (r.type === "revisite") v = labourCents(minutes, IDF_RATES.labourHour) + parts; // return travel never billed
    else v = IDF_RATES.leakCheck;
    out.push({ intervention_id: r.intervention_id, date, type: r.type, client_ref: r.client_ref, value_cents: v });
  }
  return { candidates: out, steps, cutoff };
}

export function computeUnbilled(raw: Pick<RawData, "interventionsIdf" | "facturesIdf" | "parc" | "contrats" | "pieces" | "catalogue">): EvidenceFact {
  const { candidates, steps, cutoff } = findUnbilledCandidates(raw);
  const value = sum(candidates.map((c) => c.value_cents));
  const claimed = 11_971_015;
  return {
    id: "unbilled_63k",
    title: "Older candidate unbilled work after conservative offsets (IDF)",
    value,
    unit: "eur_cents",
    vat_basis: "HT",
    details: {
      ...steps,
      candidates: candidates.length,
      cutoff_date: cutoff,
      depannage_cents: sum(candidates.filter((c) => c.type === "depannage").map((c) => c.value_cents)),
      revisite_cents: sum(candidates.filter((c) => c.type === "revisite").map((c) => c.value_cents)),
      leak_check_cents: sum(candidates.filter((c) => c.type === "controle_etancheite").map((c) => c.value_cents)),
      claimed_cents: claimed,
      difference_cents: value - claimed,
    },
    sources: [
      { file: "interventions/interventions_idf.csv", columns: ["intervention_id", "type", "statut", "resultat", "debut_intervention", "duree_sur_site_min", "client_ref", "equipement_id", "contrat_id"] },
      { file: "finance/factures_idf_sage.csv", columns: ["intervention_id", "client_ref", "nature", "date_facture"] },
      { file: "parc/parc_equipements.csv", columns: ["equipement_id", "contrat_id"] },
      { file: "contrats/contrats_maintenance.csv", columns: ["client_ref", "date_debut", "date_fin"] },
      { file: "interventions/pieces_utilisees.csv", columns: ["intervention_id", "ref_piece", "quantite"] },
      { file: "stock/catalogue_pieces.csv", columns: ["ref", "prix_vente_ht"] },
    ],
    method:
      `IDF visits, statut terminee, type depannage/revisite/controle_etancheite, no invoice with that intervention_id. Offsets: drop if visit contrat_id, parc contrat_id, or any client contract active at visit date; drop if the client has a blank-link intervention invoice 0-60 days after; drop non_resolu; drop duplicated visit ids. Older = visit before ${cutoff} (six-week cut-off). Value = 2026 IDF rate card: travel €79 (not on revisite), labour €92/h per started half-hour with 1 h minimum, leak check €145, parts at catalogue sell price.`,
    snapshot_date: SNAPSHOT_DATE,
    sample_size: candidates.length,
    caveat: "Candidate work only, priced at the 2026 rate card (older visits may have had other prices). Not verified collectible cash and not a guaranteed recovery. Lyon excluded: many Lyon invoices have a blank job link (Réf. bon), so exact matching overstates the gap. Never add to overdue invoices.",
    claimed: { value: claimed, unit: "eur_cents", text: "€119,710.15 excl. VAT across 484 older out-of-contract visits with no invoice after conservative offsets" },
    status: value === claimed && candidates.length === 484 ? "reproduced" : "not_reproduced",
    status_note:
      value === claimed && candidates.length === 484
        ? `Exact match: €${(value / 100).toFixed(2)} HT over ${candidates.length} visits with the method above.`
        : `Does not reproduce: method gives €${(value / 100).toFixed(2)} HT over ${candidates.length} visits. Do not show the €119,710.15 amount.`,
    citations: candidates.slice(0, 20).map((c) => ({ file: "interventions/interventions_idf.csv", key: c.intervention_id })),
  };
}

// ---------- within_2_days ----------
export function computeWithin2Days(raw: Pick<RawData, "devis">): EvidenceFact {
  const sent = raw.devis.filter((r) => r.date_envoi !== "");
  const within = sent.filter((r) => daysBetween(toIsoDate(r.date_demande)!, toIsoDate(r.date_envoi)!) <= 2).length;
  const pct1 = Math.round((within / sent.length) * 1000) / 10;
  return {
    id: "within_2_days",
    title: "Sent quotes that went out within 2 days of the request",
    value: within,
    unit: "count",
    details: { sent_quotes: sent.length, share_pct_1dp: pct1 },
    sources: [{ file: "commerce/devis.csv", columns: ["devis_id", "date_demande", "date_envoi"] }],
    method: "Rows with non-empty date_envoi. Delay = date_envoi - date_demande in whole calendar days. Count rows with delay <= 2. Share = count / sent rows, one decimal.",
    snapshot_date: SNAPSHOT_DATE,
    sample_size: sent.length,
    caveat: "Whole data period, all sent quotes. Calendar days. The older 19.4% figure covered early requests only; do not use it.",
    claimed: { value: 834, unit: "count", text: "17.3% (834 of 4,830) sent within 2 days" },
    status: within === 834 && sent.length === 4830 && pct1 === 17.3 ? "reproduced" : "not_reproduced",
    status_note: `${within} of ${sent.length} = ${pct1}%.`,
    citations: [{ file: "commerce/devis.csv", key: "date_envoi - date_demande <= 2" }],
  };
}

// ---------- a_envoyer_34 ----------
export function computeAEnvoyer(raw: Pick<RawData, "devis">): EvidenceFact {
  const rows = raw.devis.filter((r) => r.statut === "a_envoyer");
  const value = sum(rows.map((r) => toCents(r.montant_ht)!));
  return {
    id: "a_envoyer_34",
    title: "Drafted quotes never sent (statut a_envoyer), face value",
    value,
    unit: "eur_cents",
    vat_basis: "HT",
    details: { quotes: rows.length, unsent_with_empty_date_envoi: rows.filter((r) => r.date_envoi === "").length },
    sources: [{ file: "commerce/devis.csv", columns: ["devis_id", "statut", "montant_ht", "date_envoi"] }],
    method: "Rows with statut = a_envoyer. Value = sum of montant_ht (HT).",
    snapshot_date: SNAPSHOT_DATE,
    sample_size: rows.length,
    caveat: "Face value of drafted quotes that were never sent. Not cash and not lost revenue.",
    claimed: { value: 52_764_471, unit: "eur_cents", text: "34 never-sent drafts, €527,644.71 HT face value" },
    status: value === 52_764_471 && rows.length === 34 ? "reproduced" : "not_reproduced",
    status_note: `${rows.length} quotes, €${(value / 100).toFixed(2)} HT.`,
    citations: rows.map((r) => ({ file: "commerce/devis.csv", key: r.devis_id })),
  };
}

export const FACT_IDS = ["six_days", "within_2_days", "a_envoyer_34", "unbilled_63k", "scenario_1_32m", "dv26_01439", "parts_43_15", "visits_547", "overdue_1_94m"] as const;

export function computeAllFacts(raw: RawData): EvidenceFact[] {
  return [
    computeSixDays(raw),
    computeWithin2Days(raw),
    computeAEnvoyer(raw),
    computeUnbilled(raw),
    computeScenario(raw),
    computeDv2601439(raw),
    computeParts(raw),
    computeVisits547(raw),
    computeOverdue(raw),
  ];
}
