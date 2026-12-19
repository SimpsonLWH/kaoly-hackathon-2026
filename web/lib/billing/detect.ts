// Billing chaser analysis. Pure functions: rows in, ranked candidates out.
// Rules come from data/documents/conditions_contrats_2026.md and data/documents/grille_tarifaire_2026.md.
import type { Branch, SourceRef } from "../contract";
import type { Contract, Invoice, Normalized, Visit } from "./rows";
import { addDays, daysBetween } from "./parse";

export const SNAPSHOT_DATE = "2026-12-01"; // SCHEMA.json _meta.export_date
export const CLOSURE_DAYS = 42; // "un rapport qui n'est pas facturé six semaines après l'intervention ne l'est plus jamais"
export const OFFSET_WINDOW_DAYS = 60; // blank-reference invoice, same client, 0-60 days after the visit

const RULES_DOC: SourceRef = { file: "documents/conditions_contrats_2026.md", key: "Les trois formules / Retours / Client absent" };
const RATES_DOC: SourceRef = { file: "documents/grille_tarifaire_2026.md", key: "Grille tarifaire 2026" };

/** Rate grid 2026, cents HT. */
export const RATES: Record<Branch, { travel: number; labour_hour: number; leak_check: number }> = {
  paris: { travel: 7900, labour_hour: 9200, leak_check: 14500 },
  lyon: { travel: 6900, labour_hour: 8600, leak_check: 13500 },
};

export type Formula = Contract["formula"] | null;
export type CoverageBasis = "parc" | "visit" | "client_inferred" | "none";

export interface Coverage { basis: CoverageBasis; contract_id: string | null; formula: Formula }
export interface Line { label: string; cents: number; source: SourceRef | null }

export interface BillingCandidate {
  id: string; // "bc_<visit id>"
  category: "candidate_unbilled";
  visit_id: string;
  branch: Branch;
  client: string;
  visit_date: string;
  age_days: number;
  bucket: "older" | "recent"; // older = past the six-week closure rule at snapshot
  visit_type: Visit["type"];
  visit_status: Visit["status"];
  coverage: Coverage;
  lines: Line[];
  amount_cents: number; // HT, rate-grid estimate
  missing: string[];
  why: string;
  how_to_reject: string;
  evidence: SourceRef[];
  rank: number;
}

export interface OffsetRecord {
  visit_id: string;
  invoice_id: string;
  invoice_ht_cents: number;
  estimate_cents: number;
  reason: string;
  sources: SourceRef[];
}

export interface OverdueItem {
  id: string; // "od_<invoice id>"
  category: "billed_overdue";
  invoice_id: string;
  branch: Branch;
  client: string;
  ttc_cents: number;
  ht_cents: number;
  due: string;
  days_overdue: number;
  reminders: number;
  visit_ref: string | null;
  why: string;
  how_to_reject: string;
  evidence: SourceRef[];
  rank: number;
}

export interface BillingAnalysis {
  snapshot_date: string;
  closure_cutoff: string;
  candidates: BillingCandidate[];
  offsets: OffsetRecord[];
  overdue: OverdueItem[];
  totals: {
    candidate_cents: number;
    candidate_older_cents: number;
    candidate_recent_cents: number;
    offset_estimate_cents: number;
    overdue_ttc_cents: number;
  };
  counts: { visits: number; duplicate_visit_rows: number; billable_checked: number; billed_exact: number; offset: number; candidates: number; overdue: number };
  method: string[];
}

function activeAt(c: Contract | undefined, d: string): boolean {
  if (!c || !c.start) return false;
  return c.start <= d && (c.end == null || d <= c.end);
}

export function resolveCoverage(v: Visit, n: Pick<Normalized, "equipment">, byId: Map<string, Contract>, byClient: Map<string, Contract[]>): Coverage {
  const d = v.date!;
  const eq = v.equipment_id ? n.equipment.get(v.equipment_id) : undefined;
  if (eq?.contract_id) {
    const c = byId.get(eq.contract_id);
    if (activeAt(c, d)) return { basis: "parc", contract_id: c!.id, formula: c!.formula };
  }
  if (v.contract_id) {
    const c = byId.get(v.contract_id);
    if (activeAt(c, d)) return { basis: "visit", contract_id: c!.id, formula: c!.formula };
  }
  // Conservative: any active contract of this client counts as coverage, so we under-claim rather than over-claim.
  const best = (byClient.get(v.client) ?? []).filter((c) => activeAt(c, d))
    .sort((a, b) => formulaRank(b.formula) - formulaRank(a.formula))[0];
  if (best) return { basis: "client_inferred", contract_id: best.id, formula: best.formula };
  return { basis: "none", contract_id: null, formula: null };
}
function formulaRank(f: Formula): number { return f === "Premium" ? 3 : f === "Confort" ? 2 : f === "Essentiel" ? 1 : 0; }

/** Billable lines for one visit under its coverage, per the 2026 rules. */
export function billableLines(v: Visit, cov: Coverage, n: Pick<Normalized, "catalogue">): { lines: Line[]; missing: string[] } {
  const r = RATES[v.branch];
  const f = cov.formula;
  const lines: Line[] = [];
  const missing: string[] = [];
  const labour = () => {
    if (v.duration_min == null) { missing.push("on-site duration (labour not estimated)"); return; }
    const halfHours = Math.max(2, Math.ceil(v.duration_min / 30)); // per started half hour, 1 h minimum
    lines.push({ label: `Labour ${halfHours / 2} h (${v.duration_min} min on site)`, cents: (halfHours * r.labour_hour) / 2, source: RATES_DOC });
  };
  const parts = () => {
    for (const p of v.parts) {
      const c = n.catalogue.get(p.ref);
      if (!c) { missing.push(`catalogue price for part ${p.ref}`); continue; }
      lines.push({ label: `Part ${p.ref} x${p.qty}`, cents: Math.round(c.sale_cents * p.qty), source: { file: "stock/catalogue_pieces.csv", key: p.ref } });
    }
  };
  if (v.status === "client_absent") {
    if (f == null) lines.push({ label: "Travel fee, client absent (out of contract)", cents: r.travel, source: RATES_DOC });
    return { lines, missing };
  }
  if (v.status !== "done") return { lines, missing };
  switch (v.type) {
    case "repair":
      if (f == null) { lines.push({ label: "Travel (flat)", cents: r.travel, source: RATES_DOC }); labour(); parts(); }
      else if (f === "Essentiel") { labour(); parts(); }
      else if (f === "Confort") parts();
      break;
    case "return": // return travel is never re-billed; return labour only out of contract
      if (f == null) { labour(); parts(); }
      else if (f !== "Premium") parts();
      break;
    case "leak_check":
      if (f == null) lines.push({ label: "Leak check (flat)", cents: r.leak_check, source: RATES_DOC });
      break;
    default:
      break; // preventive (contract), installation (own invoices), quote visit (free)
  }
  return { lines, missing };
}

export function analyzeBilling(n: Normalized, snapshot = SNAPSHOT_DATE): BillingAnalysis {
  const cutoff = addDays(snapshot, -CLOSURE_DAYS);
  const byId = new Map(n.contracts.map((c) => [c.id, c]));
  const byClient = new Map<string, Contract[]>();
  for (const c of n.contracts) byClient.set(c.client, [...(byClient.get(c.client) ?? []), c]);

  const billedVisits = new Set<string>();
  const blankRef = new Map<string, Invoice[]>(); // client -> invoices without a visit reference
  for (const inv of n.invoices) {
    if (inv.visit_ref) billedVisits.add(inv.visit_ref);
    else if ((inv.nature === "intervention" || inv.nature === "reparation") && inv.client && inv.date) {
      blankRef.set(inv.client, [...(blankRef.get(inv.client) ?? []), inv]);
    }
  }
  for (const list of blankRef.values()) list.sort((a, b) => a.date!.localeCompare(b.date!) || a.id.localeCompare(b.id));
  const consumed = new Set<string>();

  const candidates: BillingCandidate[] = [];
  const offsets: OffsetRecord[] = [];
  let checked = 0, exact = 0;
  const ordered = n.visits.filter((v) => v.date && v.client && v.date <= snapshot)
    .sort((a, b) => a.date!.localeCompare(b.date!) || a.id.localeCompare(b.id));
  for (const v of ordered) {
    const cov = resolveCoverage(v, n, byId, byClient);
    const { lines, missing } = billableLines(v, cov, n);
    const amount = lines.reduce((s, l) => s + l.cents, 0);
    if (amount <= 0) continue;
    checked++;
    if (billedVisits.has(v.id)) { exact++; continue; }
    const pool = blankRef.get(v.client) ?? [];
    const hit = pool.find((inv) => !consumed.has(inv.id) && inv.date! >= v.date! && inv.date! <= addDays(v.date!, OFFSET_WINDOW_DAYS));
    if (hit) {
      consumed.add(hit.id);
      offsets.push({
        visit_id: v.id, invoice_id: hit.id, invoice_ht_cents: hit.ht_cents, estimate_cents: amount,
        reason: `Invoice ${hit.id} has no visit reference, same client, ${daysBetween(v.date!, hit.date!)} days after the visit. Treated as possibly billing this visit.`,
        sources: [v.source, hit.source],
      });
      continue;
    }
    const age = daysBetween(v.date!, snapshot);
    const bucket = v.date! < cutoff ? "older" : "recent";
    const covText = cov.basis === "none" ? "no active contract (parc, visit or client)" : `${cov.formula} contract ${cov.contract_id} (${cov.basis})`;
    const evidence: SourceRef[] = [v.source];
    if (cov.contract_id) evidence.push(byId.get(cov.contract_id)!.source);
    if (v.equipment_id && n.equipment.has(v.equipment_id)) evidence.push({ file: "parc/parc_equipements.csv", key: v.equipment_id });
    evidence.push(RULES_DOC, RATES_DOC);
    candidates.push({
      id: `bc_${v.id}`, category: "candidate_unbilled", visit_id: v.id, branch: v.branch, client: v.client,
      visit_date: v.date!, age_days: age, bucket, visit_type: v.type, visit_status: v.status, coverage: cov,
      lines, amount_cents: amount,
      missing: [...missing, "no invoice references this visit", "no unreferenced invoice for this client within 60 days"],
      why: `Completed ${v.type.replace("_", " ")} on ${v.date} (${v.status.replace("_", " ")}), coverage: ${covText}. The rules leave ${lines.map((l) => l.label).join(", ")} billable, and no invoice links to ${v.id}.`,
      how_to_reject: "Reject if the visit was billed under another reference, was a goodwill/warranty visit, or the equipment is covered by a contract not in the parc file.",
      evidence, rank: 0,
    });
  }
  candidates.sort((a, b) => b.amount_cents - a.amount_cents || b.age_days - a.age_days || a.id.localeCompare(b.id));
  candidates.forEach((c, i) => { c.rank = i + 1; });

  const overdue: OverdueItem[] = [];
  for (const inv of n.invoices) {
    if (inv.paid || !inv.due || inv.due >= snapshot) continue;
    const days = daysBetween(inv.due, snapshot);
    overdue.push({
      id: `od_${inv.id}`, category: "billed_overdue", invoice_id: inv.id, branch: inv.branch, client: inv.client,
      ttc_cents: inv.ttc_cents, ht_cents: inv.ht_cents, due: inv.due, days_overdue: days, reminders: inv.reminders,
      visit_ref: inv.visit_ref,
      why: `Invoice ${inv.id} was due ${inv.due}, has no payment date at the ${snapshot} export and ${inv.reminders} reminders recorded.`,
      how_to_reject: "Reject if payment arrived after the export, the invoice is disputed, or a credit note cancels it.",
      evidence: [inv.source], rank: 0,
    });
  }
  overdue.sort((a, b) => b.ttc_cents - a.ttc_cents || b.days_overdue - a.days_overdue || a.id.localeCompare(b.id));
  overdue.forEach((o, i) => { o.rank = i + 1; });

  const sum = (xs: number[]) => xs.reduce((s, x) => s + x, 0);
  return {
    snapshot_date: snapshot, closure_cutoff: cutoff, candidates, offsets, overdue,
    totals: {
      candidate_cents: sum(candidates.map((c) => c.amount_cents)),
      candidate_older_cents: sum(candidates.filter((c) => c.bucket === "older").map((c) => c.amount_cents)),
      candidate_recent_cents: sum(candidates.filter((c) => c.bucket === "recent").map((c) => c.amount_cents)),
      offset_estimate_cents: sum(offsets.map((o) => o.estimate_cents)),
      overdue_ttc_cents: sum(overdue.map((o) => o.ttc_cents)),
    },
    counts: {
      visits: n.visits.length, duplicate_visit_rows: n.duplicate_visit_rows, billable_checked: checked, billed_exact: exact,
      offset: offsets.length, candidates: candidates.length, overdue: overdue.length,
    },
    method: [
      "Visits deduplicated by visit ID (first row kept).",
      "Coverage: parc contract of the equipment, then contract on the visit, then any active contract of the client (conservative).",
      "Billable lines from conditions_contrats_2026.md and grille_tarifaire_2026.md; parts at catalogue sale price; missing duration or price lowers the estimate.",
      "Billed: an invoice references the visit ID (IDF intervention_id, Lyon Réf. bon).",
      `Offset: an unreferenced intervention/repair invoice of the same client 0-${OFFSET_WINDOW_DAYS} days after the visit removes the visit (each invoice used once).`,
      `Older = visit before ${cutoff} (six-week closure rule at the ${snapshot} export).`,
      "Overdue = no payment date and due date before the export date; amounts incl. VAT; already billed, a separate category.",
      "Estimates are candidate work for review, not collectible cash.",
    ],
  };
}
