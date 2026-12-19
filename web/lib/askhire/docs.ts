// First-task documents for roles hired from a bottleneck. Each doc is built from the data only: tables of
// branch, dates, parts and amounts. Customer names, codes and addresses never enter a doc.
import { findCustomer, findPart, loadIndex } from "../data";
import type { ContractRec, InvoiceRec } from "../data/types";
type Branch = InvoiceRec["branch"];
import type { SourceRef } from "../contract";
import { getFact } from "../evidence";
import { fileable, warrantyGap, WARRANTY_AS_OF } from "../hire/warranty";
import { AS_OF, type ChoiceKey, expiringContracts, nextRenewal } from "../hire/evidence";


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
  warranty: "wd_warranty_claims",
  renewals: "wd_renewals_list",
  parts: "wd_parts_pickup",
};
export const OWNERS: Record<ChoiceKey, string> = {
  warranty: "emp_warranty_01",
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

export interface DraftInput { role: ChoiceKey; facts: Record<string, string>; fallback: DocDraft[] }

const BRAND_CHANNEL: Record<string, string> = {
  Polarys: "online portal", "Glacéo": "PDF form by email", Vulcane: "PDF form by email, part returned",
  Frigonord: "email to the distributor", Thermaline: "email to the distributor", Inoxa: "distributor portal", Kalda: "PDF form by email",
};

export function warrantyDoc(now: string): { doc: Omit<WorkDoc, "drafts">; draft: DraftInput } {
  const g = warrantyGap();
  const open = fileable(g);
  const openSum = open.reduce((a, m) => a + m.credit_cents, 0);
  const rows = open.map((m, n) => [
    String(n + 1),
    m.job_date,
    FAMILY[m.family] ?? "Other part",
    m.brand,
    BRAND_CHANNEL[m.brand] ?? "email",
    `${m.days_left} day${m.days_left === 1 ? "" : "s"}`,
    eur(m.credit_cents),
  ]);
  const first = open[0];
  const claim = first
    ? `Bonjour,\n\nNous souhaitons ouvrir une demande de garantie pour une pièce ${first.brand} remplacée le ${first.job_date} (référence ${first.ref}), sur un équipement encore sous garantie constructeur. Vous trouverez le numéro de série et la photo de la plaque signalétique en pièce jointe.\n\nMerci de nous confirmer la prise en charge de la pièce et du forfait main-d'œuvre.\n\nCordialement,\nService achats, Brévane Froid & Cuisine`
    : "";
  return {
    doc: {
      id: DOC_IDS.warranty,
      role: "warranty",
      owner: OWNERS.warranty,
      title: "Warranty claims to file now",
      summary: `${open.length} missed claims can still be filed, worth ${eur(openSum)}. In all, ${g.unclaimed} of ${g.eligible} parts fitted under warranty were never claimed (${eur(g.credit_cents, 0)}).`,
      table: {
        columns: ["#", "Job date", "Part", "Brand", "How to claim", "Days left", "Credit excl. VAT"],
        rows,
        note: `Days left in the 60-day claim window on ${WARRANTY_AS_OF}, the export date. Credit = part buy price + €65 labour allowance. Paris jobs only: Lyon jobs have no machine id.`,
      },
      sources: open.map((m) => ({ file: "interventions/pieces_utilisees.csv", key: `${m.intervention_id} ${m.ref}` })),
      created_at: now,
      approval_id: `apr_${DOC_IDS.warranty}`,
      on_approve: ON_APPROVE,
    },
    draft: {
      role: "warranty",
      facts: first ? { brand: first.brand, date: first.job_date, ref: first.ref } : {},
      fallback: first ? [{ label: "Claim message in French", lang: "fr", text: claim, via: "rules" }] : [],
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
  warranty: warrantyDoc,
  renewals: renewalsDoc,
  parts: partsDoc,
};
