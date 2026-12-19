// Quotes that were drafted and never sent (devis.csv statut a_envoyer), read from the data index.
import { findIntervention, loadIndex, type QuoteRec } from "@/lib/data";
import { detectMachineType } from "@/lib/tom/evidence";
import type { Branch } from "@/lib/contract";

export const AS_OF = "2026-12-19";
export const SHOWCASE_ID = "DV26-01439";

const WORK_EN: Record<string, string> = {
  "Installation chambre froide / cuisine complète": "New cold room or full kitchen",
  "Remplacement équipement": "Replace a machine",
  "Réparation lourde": "Major repair",
  "Remplacement vitrine réfrigérée": "Replace a refrigerated display",
  "Extension / ajout matériel": "Add equipment",
  "Contrat de maintenance": "Maintenance contract",
  "Remplacement armoire réfrigérée": "Replace a refrigerated cabinet",
  "Remplacement cellule de refroidissement": "Replace a blast chiller",
  "Remplacement saladette / table réfrigérée": "Replace a refrigerated prep table",
};
export const workTypeEn = (w: string) => WORK_EN[w] ?? w;
export const branchEn = (b: Branch) => (b === "lyon" ? "Lyon" : "Paris area");

export interface WaitingQuote {
  id: string;
  branch: Branch;
  branch_label: string;
  work_type: string;
  work_type_label: string;
  requested: string | null;
  age_days: number | null;
  value_cents: number;
  /** Kept in the API for traceability; the page does not show it. */
  customer_id: string;
  intervention_id: string | null;
  showcase: boolean;
  /** What the technician wrote on the linked visit, when there is one. */
  field_note: string | null;
}

const dayMs = 86_400_000;
const ageDays = (d: string | null) => (d ? Math.floor((Date.parse(AS_OF) - Date.parse(d)) / dayMs) : null);

function toWaiting(r: QuoteRec): WaitingQuote {
  const i = r.intervention_id ? findIntervention(r.intervention_id) : null;
  return {
    id: r.id, branch: r.branch, branch_label: branchEn(r.branch), work_type: r.work_type, work_type_label: workTypeEn(r.work_type),
    requested: r.requested, age_days: ageDays(r.requested), value_cents: r.amount_cents ?? 0, customer_id: r.customer_id,
    intervention_id: r.intervention_id, showcase: r.id === SHOWCASE_ID, field_note: i?.report ?? i?.symptom ?? null,
  };
}

export function waitingQuotes(): { quotes: WaitingQuote[]; count: number; total_cents: number; as_of: string } {
  const quotes = loadIndex("quotes").filter((r) => r.status === "a_envoyer").map(toWaiting);
  quotes.sort((a, b) => Number(b.showcase) - Number(a.showcase) || b.value_cents - a.value_cents);
  return { quotes, count: quotes.length, total_cents: quotes.reduce((s, q) => s + q.value_cents, 0), as_of: AS_OF };
}

export function findWaiting(id: string): WaitingQuote | null {
  return waitingQuotes().quotes.find((q) => q.id === id) ?? null;
}

/** The request Tom works from: the real row in plain words. Machine type comes from the work type and the visit notes. */
export function caseInput(q: WaitingQuote) {
  const machineHint = detectMachineType(`${q.work_type} ${q.field_note ?? ""}`);
  const lines = [
    `This quote was drafted on ${q.requested ?? "an unknown date"} and never sent (${q.age_days ?? "?"} days ago).`,
    `Work: ${q.work_type_label}. Branch: ${q.branch_label}. Drafted value: €${(q.value_cents / 100).toFixed(2)} excl. VAT.`,
  ];
  lines.push("Build a fresh repair estimate from the 2026 rate card, so it can be compared with the drafted price before it goes out.");
  return { quoteId: q.id, text: lines.join("\n"), branch: q.branch, machineHint, label: `${q.work_type_label}, ${q.branch_label}` };
}
