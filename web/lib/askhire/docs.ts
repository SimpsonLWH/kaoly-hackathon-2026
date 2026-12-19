// First-task documents for roles hired from a bottleneck. Each doc is built from the data index only: tables of
// branch, dates and amounts. Customer names, codes and addresses never enter a doc.
import { findCustomer, findPart, loadIndex } from "../data";
import type { ContractRec, InvoiceRec } from "../data/types";
type Branch = InvoiceRec["branch"];
import type { SourceRef } from "../contract";
import { getFact } from "../evidence";
import { AS_OF, type ChoiceKey, expiringContracts, nextRenewal } from "../hire/evidence";

export const OVERDUE_AS_OF = "2026-12-01"; // export date of the invoice files; same cut as the overdue fact

export interface DocTable { columns: string[]; rows: string[][]; note?: string }
export interface DocDraft { label: string; lang: "fr" | "en"; text: string; via: "model" | "rules" }
export interface WorkDoc {
  id: string;
  role: ChoiceKey;
  owner: string;
  title: string;
  summary: string;
  table: DocTable;
  drafts: DocDraft[];
  sources: SourceRef[];
  created_at: string;
  approval_id: string;
  on_approve: string;
}

export const DOC_IDS: Record<ChoiceKey, string> = {
  collections: "wd_collections_first20",
  renewals: "wd_renewals_list",
  parts: "wd_parts_pickup",
};
export const OWNERS: Record<ChoiceKey, string> = {
  collections: "emp_collections_01",
  renewals: "emp_renewals_01",
  parts: "emp_parts_01",
};
export const ON_APPROVE = "On approve: the plan is marked approved. No messages are sent.";

const BRANCH: Record<Branch, string> = { paris: "Paris", lyon: "Lyon" };
const eur = (cents: number, digits = 2) =>
  `€${(cents / 100).toLocaleString("en-GB", { minimumFractionDigits: digits, maximumFractionDigits: digits })}`;
const daysBetween = (a: string, b: string) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);
const FAMILY: Record<string, string> = {
  COMP: "Compressor", VEVAP: "Evaporator fan", VCOND: "Condenser fan", REGUL: "Controller board", SONDE: "Temperature probe",
  THERM: "Thermostat", JOINT: "Door seal", RESIS: "Defrost heater", DETEN: "Expansion valve", FILTR: "Filter drier",
  FLUID: "Refrigerant", POMPE: "Drain pump", ELECV: "Water valve", CONTA: "Contactor", CONDO: "Start capacitor",
  BRAS: "Wash arm", SURCH: "Boiler", GENVA: "Steam generator", CHARN: "Door hinge", MOTEX: "Extraction motor",
};
const branchOf = (b: Branch | null | undefined) => (b ? BRANCH[b] ?? b : "Unknown");

/** Unpaid and past due at the export date, largest amount incl. VAT first. */
export function overdueInvoices(invoices: InvoiceRec[] = loadIndex("invoices")): InvoiceRec[] {
  return invoices
    .filter((i) => !i.paid && (i.due ?? "9999") < OVERDUE_AS_OF && i.amount_ttc_cents != null)
    .sort((a, b) => (b.amount_ttc_cents ?? 0) - (a.amount_ttc_cents ?? 0) || a.id.localeCompare(b.id));
}

export interface DraftInput { role: ChoiceKey; facts: Record<string, string>; fallback: DocDraft[] }

export function collectionsDoc(now: string): { doc: Omit<WorkDoc, "drafts">; draft: DraftInput } {
  const all = overdueInvoices();
  const top = all.slice(0, 20);
  const total = all.reduce((a, i) => a + (i.amount_ttc_cents ?? 0), 0);
  const topSum = top.reduce((a, i) => a + (i.amount_ttc_cents ?? 0), 0);
  const rows = top.map((i, n) => [
    String(n + 1),
    branchOf(i.branch),
    ((d) => `${d} day${d === 1 ? "" : "s"}`)(daysBetween(i.due!, OVERDUE_AS_OF)),
    String(i.reminders ?? 0),
    eur(i.amount_ttc_cents ?? 0),
  ]);
  const first = top[0];
  const firstAmount = eur(first.amount_ttc_cents ?? 0);
  const firstDays = String(daysBetween(first.due!, OVERDUE_AS_OF));
  const fr = `Bonjour,\n\nSauf erreur de notre part, une facture de ${firstAmount} TTC reste impayée, avec ${firstDays} jours de retard sur son échéance. Si le règlement est déjà parti, merci de ne pas tenir compte de ce message. Sinon, pourriez-vous nous indiquer la date de paiement prévue ?\n\nNous restons à votre disposition pour toute question.\n\nCordialement,\nService comptabilité, Brévane Froid & Cuisine`;
  const en = `Hello,\n\nOur records show an invoice of ${firstAmount} incl. VAT that is ${firstDays} days past its due date. If you have already paid, please ignore this message. If not, could you tell us when we can expect payment?\n\nWe are happy to answer any questions.\n\nKind regards,\nAccounts team, Brévane Froid & Cuisine`;
  return {
    doc: {
      id: DOC_IDS.collections,
      role: "collections",
      owner: OWNERS.collections,
      title: "Overdue invoices: first 20 to chase",
      summary: `${eur(topSum, 0)} sits in these 20 invoices, out of ${eur(total, 0)} overdue across ${all.length.toLocaleString("en-GB")}. Largest first.`,
      table: {
        columns: ["#", "Branch", "Late by", "Reminders", "Amount incl. VAT"],
        rows,
        note: `Unpaid and past due on ${OVERDUE_AS_OF}, the export date. Customer details stay in the accounts system.`,
      },
      sources: top.map((i) => ({ file: i.branch === "lyon" ? "finance/factures_lyon_ebp.csv" : "finance/factures_idf_sage.csv", key: i.id })),
      created_at: now,
      approval_id: `apr_${DOC_IDS.collections}`,
      on_approve: ON_APPROVE,
    },
    draft: {
      role: "collections",
      facts: { amount: firstAmount, days_late: firstDays },
      fallback: [
        { label: "Reminder in French", lang: "fr", text: fr, via: "rules" },
        { label: "Reminder in English", lang: "en", text: en, via: "rules" },
      ],
    },
  };
}

export function renewalsDoc(now: string): { doc: Omit<WorkDoc, "drafts">; draft: DraftInput } {
  const contracts = loadIndex("contracts");
  const exp = expiringContracts(contracts);
  const ids = new Set(exp.ids);
  const due = contracts
    .filter((c) => ids.has(c.id))
    .map((c) => ({ c, next: nextRenewal(c)! }))
    .sort((a, b) => a.next.localeCompare(b.next) || (b.c.annual_cents ?? 0) - (a.c.annual_cents ?? 0));
  const branch = (c: ContractRec) => branchOf(findCustomer(c.customer_id)?.branch);
  const rows = due.map(({ c, next }, n) => [String(n + 1), next, branch(c), c.tier, eur(c.annual_cents ?? 0, 0)]);
  const first = due[0];
  const letter = `Bonjour,\n\nVotre contrat de maintenance ${first.c.tier} arrive à échéance le ${first.next}. Il ne se renouvelle pas tout seul : il nous faut votre accord pour continuer l'entretien de vos équipements, au tarif actuel de ${eur(first.c.annual_cents ?? 0, 0)} HT par an.\n\nUne simple réponse à ce message suffit. Nous pouvons aussi en parler par téléphone.\n\nCordialement,\nService commercial, Brévane Froid & Cuisine`;
  return {
    doc: {
      id: DOC_IDS.renewals,
      role: "renewals",
      owner: OWNERS.renewals,
      title: "Contracts ending soon: renewal list",
      summary: `${exp.count} contracts worth ${eur(exp.annual_cents, 0)} a year end by ${exp.until} unless the customer says yes. Soonest first.`,
      table: {
        columns: ["#", "Renewal date", "Branch", "Plan", "Value per year excl. VAT"],
        rows,
        note: `Active contracts that renew only on the customer's yes, with a renewal date between ${AS_OF} and ${exp.until}.`,
      },
      sources: due.map(({ c }) => ({ file: "contrats/contrats_maintenance.csv", key: c.id })),
      created_at: now,
      approval_id: `apr_${DOC_IDS.renewals}`,
      on_approve: ON_APPROVE,
    },
    draft: {
      role: "renewals",
      facts: { plan: first.c.tier, renewal_date: first.next, annual: eur(first.c.annual_cents ?? 0, 0) },
      fallback: [{ label: "Renewal letter in French", lang: "fr", text: letter, via: "rules" }],
    },
  };
}

export function partsDoc(now: string): { doc: Omit<WorkDoc, "drafts">; draft: DraftInput } {
  const fact = getFact("parts_43_15");
  const matched = String((fact?.details as Record<string, unknown> | undefined)?.matched_planif_ids ?? "").split(",").filter(Boolean);
  const byId = new Map(loadIndex("interventions_planned").map((p) => [p.id, p]));
  const jobs = matched.map((id) => byId.get(id)).filter((p): p is NonNullable<typeof p> => !!p)
    .sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
  const warehouse = (b: Branch) => (b === "lyon" ? "Vénissieux" : "Gennevilliers");
  const rows = jobs.map((p, n) => [String(n + 1), p.date, warehouse(p.branch), FAMILY[findPart(p.part_awaited ?? "")?.family ?? ""] ?? "Other part"]);
  return {
    doc: {
      id: DOC_IDS.parts,
      role: "parts",
      owner: OWNERS.parts,
      title: "Parts pickup list",
      summary: `${jobs.length} waiting jobs have their part on a warehouse shelf. Pick these up first.`,
      table: {
        columns: ["#", "Job date", "Warehouse", "Part family"],
        rows,
        note: "Stock is one export snapshot. A match means the part is listed in stock at the branch, not that it is free to use.",
      },
      sources: jobs.map((p) => ({ file: "interventions/interventions_planifiees.csv", key: p.id })),
      created_at: now,
      approval_id: `apr_${DOC_IDS.parts}`,
      on_approve: ON_APPROVE,
    },
    draft: { role: "parts", facts: {}, fallback: [] },
  };
}

export const BUILDERS: Record<ChoiceKey, (now: string) => { doc: Omit<WorkDoc, "drafts">; draft: DraftInput }> = {
  collections: collectionsDoc,
  renewals: renewalsDoc,
  parts: partsDoc,
};
