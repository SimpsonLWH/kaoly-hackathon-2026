// Quotes that were drafted and never sent (devis.csv statut a_envoyer), read from the data index.
import { readFileSync } from "node:fs";
import path from "node:path";
import { findIntervention, findQuote, loadIndex, parseCsv, type QuoteRec } from "@/lib/data";
import { findDataDir } from "@/lib/tom/data";
import type { WaitingCaseInput } from "@/lib/tom/machine";
import { detectMachineType } from "@/lib/tom/evidence";
import type { Branch, SourceRef } from "@/lib/contract";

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

const dateLong = (d: string | null) =>
  d ? new Date(`${d}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "an unknown date";

let contacts: Map<string, boolean> | null = null;
/** Customer ids with a phone or email on file in the two CRM exports. */
function contactOnFile(customerId: string): boolean {
  if (!contacts) {
    contacts = new Map();
    const dir = findDataDir();
    for (const r of parseCsv(readFileSync(path.join(dir, "crm/clients_idf_sellsy.csv"), "utf8"))) {
      contacts.set(r.id_client, Boolean((r.telephone ?? "").trim() || (r.email ?? "").trim()));
    }
    for (const r of parseCsv(readFileSync(path.join(dir, "crm/clients_lyon_ebp.csv"), "utf8").replace(/^\uFEFF/, ""), ";")) {
      contacts.set(r.Code, Boolean((r["Tél"] ?? "").trim()));
    }
  }
  return contacts.get(customerId) ?? false;
}

/** Tom's review of the existing draft: the original price, and what is or is not on file. Nothing is re-priced. */
export function caseInput(q: WaitingQuote): WaitingCaseInput {
  const rec = findQuote(q.id);
  const visit = q.intervention_id ? findIntervention(q.intervention_id) : null;
  const machineHint = detectMachineType(`${q.work_type} ${q.field_note ?? ""}`);
  const draftedOn = dateLong(q.requested);
  const sources: SourceRef[] = [rec?.src ?? { file: "commerce/devis.csv", key: q.id }];
  if (visit) sources.push(visit.src);
  const checks = [
    { label: "Customer contact", ok: contactOnFile(q.customer_id), yes: "Customer phone or email is on file", no: "No customer phone or email on file" },
    { label: "Visit report", ok: Boolean(visit?.report), yes: "The technician's visit report is on file", no: "No visit report linked to this quote" },
    { label: "Machine", ok: Boolean(visit?.equipment), yes: "The machine is identified from the visit", no: "The machine is not identified" },
  ];
  const text = [
    `A quote drafted on ${draftedOn} was never sent. It has waited ${q.age_days ?? "?"} days.`,
    `Work: ${q.work_type_label}. Branch: ${q.branch_label}. Drafted price: €${(q.value_cents / 100).toLocaleString("en-GB", { minimumFractionDigits: 2 })} excl. VAT.`,
  ].join("\n");
  return {
    quoteId: q.id, text, branch: q.branch, machineHint, label: `${q.work_type_label}, ${q.branch_label}`,
    draft: {
      value_cents: q.value_cents, work_label: q.work_type_label, drafted_on: draftedOn, age_days: q.age_days ?? 0,
      sources, checks: checks.map((c) => ({ label: c.label, ok: c.ok, text: c.ok ? c.yes : c.no })),
    },
  };
}
