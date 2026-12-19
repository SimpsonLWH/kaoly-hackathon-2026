// Evidence fact ids used by the court beats. The court module does not own the numbers.
// It holds the id, the required definition and the caveat. The value comes from the
// facts manifest (foundation / data workers) at request time via `resolveFacts`.
// One fact (dv26_01439) is checked here directly from the raw row as a self-test.

import type { SourceRef } from "../contract";

export type FactId =
  | "six_days" | "unbilled_63k" | "scenario_1_32m" | "dv26_01439"
  | "parts_43_15" | "visits_547" | "overdue_1_94m" | "within_2_days" | "a_envoyer_34";

export type FactCategory = "timing" | "billable_candidate" | "scenario" | "pipeline" | "operations" | "overdue_cash";

export interface FactSpec {
  id: FactId;
  title: string;
  category: FactCategory;
  definition: string; // what the number is
  caveat: string; // what the number is not
  sources: SourceRef[];
}

/** Resolved value from the facts manifest. Amounts are integer cents. */
export interface FactValue {
  id: FactId;
  value: number | null; // null = not reproduced, do not show
  unit: "days" | "cents" | "count" | "ratio";
  display: string;
  verified: boolean;
  sources?: SourceRef[];
}

export const FACTS: Record<FactId, FactSpec> = {
  six_days: {
    id: "six_days", title: "Median request-to-send", category: "timing",
    definition: "Historical median days from quote request to send, over sent quotes in commerce/devis.csv.",
    caveat: "Not time to customer acceptance. Not a draft-ready SLA. Shown beside the live case's two clocks.",
    sources: [{ file: "commerce/devis.csv", key: "date_demande,date_envoi" }],
  },
  within_2_days: {
    id: "within_2_days", title: "Quotes sent within 2 days", category: "timing",
    definition: "Sent quotes that went out within 2 calendar days of the request, over all sent quotes.",
    caveat: "Whole data period. Calendar days, not business days.",
    sources: [{ file: "commerce/devis.csv", key: "date_demande,date_envoi" }],
  },
  a_envoyer_34: {
    id: "a_envoyer_34", title: "Drafted quotes never sent", category: "pipeline",
    definition: "Quotes with status a_envoyer and no send date, and their total value excl. VAT.",
    caveat: "Face value of drafts. Not cash and not lost revenue.",
    sources: [{ file: "commerce/devis.csv", key: "statut=a_envoyer" }],
  },
  unbilled_63k: {
    id: "unbilled_63k", title: "Candidate unbilled work", category: "billable_candidate",
    definition: "Older completed out-of-contract Paris visits with no matching invoice, after conservative offsets, priced at the 2026 rate card.",
    caveat: "Candidate only. Not verified collectible cash. Not guaranteed recovery.",
    sources: [
      { file: "interventions/interventions_idf.csv", key: "*" },
      { file: "finance/factures_idf_sage.csv", key: "*" },
    ],
  },
  scenario_1_32m: {
    id: "scenario_1_32m", title: "Scenario: +5 pts conversion", category: "scenario",
    definition: "Additional accepted order value if conversion by quoted value rose 5 percentage points on Jan-Nov sent value.",
    caveat: "Assumption, not profit, cash, causation or forecast. Not stacked with other categories. Not €1.32M net income.",
    sources: [{ file: "commerce/devis.csv", key: "statut,montant_ht" }],
  },
  dv26_01439: {
    id: "dv26_01439", title: "Drafted quote never sent", category: "pipeline",
    definition: "Quote DV26-01439, status a_envoyer, no send date.",
    caveat: "A drafted quote that was never sent. Not proven lost revenue.",
    sources: [{ file: "commerce/devis.csv", key: "DV26-01439" }],
  },
  parts_43_15: {
    id: "parts_43_15", title: "Jobs awaiting parts", category: "operations",
    definition: "Jobs awaiting parts in the 1-5 December export, and in-building stock matches.",
    caveat: "Show the match count only if parts aliases, warehouse/site and quantity reproduce it.",
    sources: [
      { file: "interventions/interventions_planifiees.csv", key: "*" },
      { file: "stock/stock_magasins.csv", key: "*" },
    ],
  },
  visits_547: {
    id: "visits_547", title: "Quotes linked to visits", category: "operations",
    definition: "Quote records linked to a technician visit, over all quote records.",
    caveat: "Denominator is all quote records, not all inbound requests.",
    sources: [{ file: "commerce/devis.csv", key: "intervention_liee" }],
  },
  overdue_1_94m: {
    id: "overdue_1_94m", title: "Overdue invoices (billed)", category: "overdue_cash",
    definition: "Overdue invoices at export date, incl. VAT, already billed.",
    caveat: "Already billed. Separate from candidate unbilled work. No double count.",
    sources: [
      { file: "finance/factures_idf_sage.csv", key: "*" },
      { file: "finance/factures_lyon_ebp.csv", key: "*" },
    ],
  },
};

export type FactLookup = (id: FactId) => FactValue | null | undefined;

/** Join specs with manifest values. Missing or unverified values show as "not reproduced". */
export function resolveFacts(ids: FactId[], lookup: FactLookup): (FactSpec & { resolved: FactValue | null })[] {
  return ids.map((id) => {
    const v = lookup(id) ?? null;
    return { ...FACTS[id], resolved: v && v.verified && v.value !== null ? v : null };
  });
}

// ---- Self-check for dv26_01439 directly from the raw quote row ----

export interface Dv26Check {
  found: boolean;
  agence?: string;
  client_ref?: string;
  date_demande?: string;
  date_envoi?: string;
  amount_cents?: number;
  statut?: string;
  intervention_liee?: string;
  days_unsent?: number; // days from date_demande to asOf
  a_envoyer_count: number;
}

/** Parse a French decimal ("8242.09" or "8 242,09") to integer cents without float drift. */
export function toCents(s: string): number {
  const t = s.replace(/[\s  ]/g, "").replace(",", ".");
  if (!/^-?\d+(\.\d{1,2})?$/.test(t)) throw new Error(`bad amount: ${s}`);
  const neg = t.startsWith("-");
  const [i, d = ""] = t.replace("-", "").split(".");
  const c = Number(i) * 100 + Number((d + "00").slice(0, 2));
  return neg ? -c : c;
}

function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(b + "T00:00:00Z") - Date.parse(a + "T00:00:00Z")) / 86_400_000);
}

/** Paris quotes file is comma separated, no quoted commas in the used columns. */
export function checkDv2601439(csvText: string, asOf = "2026-12-19"): Dv26Check {
  const lines = csvText.replace(/^﻿/, "").split(/\r?\n/).filter(Boolean);
  const header = lines[0].split(",");
  const col = (n: string) => header.indexOf(n);
  let a_envoyer_count = 0;
  let row: string[] | null = null;
  for (const line of lines.slice(1)) {
    const cells = line.split(",");
    if (cells[col("statut")] === "a_envoyer") a_envoyer_count++;
    if (cells[col("devis_id")] === "DV26-01439") row = cells;
  }
  if (!row) return { found: false, a_envoyer_count };
  const get = (n: string) => row![col(n)] ?? "";
  return {
    found: true,
    agence: get("agence"),
    client_ref: get("client_ref"),
    date_demande: get("date_demande"),
    date_envoi: get("date_envoi"),
    amount_cents: toCents(get("montant_ht")),
    statut: get("statut"),
    intervention_liee: get("intervention_liee"),
    days_unsent: daysBetween(get("date_demande"), asOf),
    a_envoyer_count,
  };
}
