// "Was this billed?": recent completed jobs from the data index, and a plain answer from the reconciliation trace.
import { readFileSync } from "node:fs";
import path from "node:path";
import { findInvoice, loadIndex, type InterventionRec } from "@/lib/data";
import type { SourceRef } from "../contract";
import { dataDir, getBilling } from "./load";
import { parseCsv } from "./parse";
import { FILES } from "./rows";
import { trace } from "./service";

const WORK_TYPE: Record<string, string> = {
  depannage: "Breakdown repair", dep: "Breakdown repair",
  visite_devis: "Quote visit", visite: "Quote visit",
  revisite: "Return visit", retour: "Return visit",
  installation: "Installation", instal: "Installation",
  controle_etancheite: "Leak check", "ctrl fluide": "Leak check",
  preventive: "Maintenance visit", prev: "Maintenance visit",
};
export const WORK_TYPES = ["Breakdown repair", "Return visit", "Quote visit", "Installation", "Leak check", "Maintenance visit"];

const MACHINES: [RegExp, string][] = [
  [/gla[cç]/i, "Ice machine"], [/lave|plonge/i, "Dishwasher"], [/four mixte|\bfour\b/i, "Combi oven"],
  [/hotte|extract/i, "Extraction hood"], [/cellule/i, "Blast chiller"], [/fourneau|plaque|piano/i, "Cooking range"],
  [/chambre froide n[ée]g|n[ée]gati/i, "Freezer room"], [/chambre froide|cave|chambre/i, "Cold room"],
  [/vitrine/i, "Display fridge"], [/saladette|table/i, "Prep fridge"], [/armoire|frigo|r[ée]frig/i, "Fridge"],
  [/condens|groupe/i, "Condensing unit"],
];
export function machineName(text: string): string {
  for (const [re, name] of MACHINES) if (re.test(text)) return name;
  return "Kitchen equipment";
}

let parcTypes: Map<string, string> | null = null;
function parcType(eq: string): string | null {
  if (!parcTypes) {
    parcTypes = new Map();
    for (const r of parseCsv(readFileSync(path.join(dataDir(), FILES.parc), "utf8"), ",")) parcTypes.set(r.equipement_id, r.type);
  }
  return parcTypes.get(eq) ?? null;
}

export interface CompletedJob { id: string; date: string; branch: "paris" | "lyon"; work_type: string; machine: string }

function toJob(i: InterventionRec): CompletedJob {
  const eqText = /^EQ-\d+$/.test(i.equipment) ? parcType(i.equipment) ?? "" : i.equipment;
  return {
    id: i.id, date: (i.date ?? i.requested ?? "").slice(0, 10), branch: i.branch as CompletedJob["branch"],
    work_type: WORK_TYPE[i.type.toLowerCase()] ?? "Other visit", machine: machineName(eqText),
  };
}

let completed: CompletedJob[] | null = null;
function allCompleted(): CompletedJob[] {
  if (!completed) {
    completed = loadIndex("interventions")
      .filter((i) => i.status.trim().toLowerCase() === "terminee" && (i.date || i.requested))
      .map(toJob)
      .sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
  }
  return completed;
}

export function listCompleted(f: { q?: string; branch?: string; type?: string; date?: string; limit?: number }): { total: number; jobs: CompletedJob[] } {
  const q = f.q?.trim().toLowerCase();
  const hits = allCompleted().filter((j) =>
    (!f.branch || j.branch === f.branch) &&
    (!f.type || j.work_type === f.type) &&
    (!f.date || j.date === f.date) &&
    (!q || `${j.date} ${j.branch} ${j.work_type} ${j.machine}`.toLowerCase().includes(q)));
  return { total: hits.length, jobs: hits.slice(0, Math.min(f.limit ?? 50, 50)) };
}

export interface Chip { label: string; src: SourceRef }
export interface BilledAnswer {
  id: string;
  answer: "invoiced" | "contract" | "on_list" | "nothing_to_bill" | "unknown";
  headline: string;
  detail: string;
  chips: Chip[];
  job: CompletedJob | null;
}

const eur = (cents: number) => `€${(cents / 100).toLocaleString("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const day = (d: string) => new Date(`${d.slice(0, 10)}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

export function wasBilled(id: string): BilledAnswer {
  const { a, n } = getBilling();
  const t = trace(a, n, id);
  const job = allCompleted().find((j) => j.id === id) ?? null;
  const chips: Chip[] = [];
  if (t.visit) chips.push({ label: "Job report", src: t.visit });
  for (const s of t.invoices) chips.push({ label: "Invoice", src: s });
  if (t.contract) chips.push({ label: "Maintenance contract", src: t.contract });
  const base = { id, chips, job };
  if (t.status === "billed" || t.status === "billed_overdue" || t.status === "offset") {
    const inv = t.invoices.map((s) => findInvoice(s.key)).find((x) => x && x.date);
    const amount = inv?.amount_ht_cents ?? null;
    const late = t.status === "billed_overdue" ? " Still unpaid and past its due date." : "";
    return {
      ...base, answer: "invoiced",
      headline: inv ? `Yes. ${amount != null ? `${eur(amount)} excl. VAT, invoiced` : "Invoiced"} on ${day(inv.date!)}.` : "Yes. An invoice covers this job.",
      detail: (t.status === "offset" ? "Same customer, a few days later. The invoice does not name the job." : "The invoice names this job.") + late,
    };
  }
  if (t.status === "candidate_unbilled") {
    const cents = t.row?.category === "candidate_unbilled" ? t.row.amount_cents : null;
    return {
      ...base, answer: "on_list",
      headline: cents ? `No invoice found. About ${eur(cents)} excl. VAT to bill.` : "No invoice found. Something here is billable.",
      detail: "It is on my list. Finance approves or rejects it in my thread before any invoice goes out.",
    };
  }
  if (t.status === "not_billable" && t.contract) {
    return { ...base, answer: "contract", headline: "No invoice found, and none is due. A maintenance contract covers this job.", detail: "The customer pays for this work through the contract." };
  }
  if (t.status === "not_billable") {
    const why: Record<string, string> = {
      Installation: "Installations are invoiced with the equipment sale, not per visit.",
      "Quote visit": "Quote visits are free.",
      "Return visit": "Return visits are not billed a second time.",
    };
    return { ...base, answer: "nothing_to_bill", headline: "No invoice found, and none is due.", detail: why[job?.work_type ?? ""] ?? "Nothing on this job is billable under its cover." };
  }
  return { ...base, answer: "unknown", headline: "I cannot find this job in the records.", detail: "" };
}
