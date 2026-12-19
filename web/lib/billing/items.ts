// Turn analysis rows into ApprovalItems and traces.
import type { ApprovalItem, SourceRef } from "../contract";
import type { BillingAnalysis, BillingCandidate, OverdueItem } from "./detect";

export const BILLING_OWNER = "emp_billing_01";
export const TOM = "emp_tom_01";

export function candidateToItem(c: BillingCandidate): ApprovalItem {
  return {
    id: `appr_${c.id}`,
    kind: "invoice_draft",
    title: `Draft invoice for visit ${c.visit_id} (${c.branch}, ${c.visit_date})`,
    owner: BILLING_OWNER,
    amount_cents: c.amount_cents,
    evidence: c.evidence,
    on_approve:
      "Records an internal invoice draft in the sandbox and one billable_candidate ledger event. No invoice is issued, no email is sent, nothing counts as cash collected.",
    state: "pending",
    session_id: null,
    ref: { candidate_id: c.id },
  };
}

export function overdueToItem(o: OverdueItem): ApprovalItem {
  return {
    id: `appr_${o.id}`,
    kind: "reminder",
    title: `Payment reminder draft for invoice ${o.invoice_id} (${o.days_overdue} days overdue)`,
    owner: BILLING_OWNER,
    amount_cents: o.ttc_cents,
    evidence: o.evidence,
    on_approve:
      "Records an internal reminder draft for the collections team and one overdue_cash ledger event. No email is sent to any customer, nothing counts as cash collected.",
    state: "pending",
    session_id: null,
    ref: { candidate_id: o.id },
  };
}

export type BillingRow = BillingCandidate | OverdueItem;

export function findRow(a: BillingAnalysis, id: string): BillingRow | null {
  const key = id.replace(/^appr_/, "");
  if (key.startsWith("bc_")) return a.candidates.find((c) => c.id === key) ?? null;
  if (key.startsWith("od_")) return a.overdue.find((o) => o.id === key) ?? null;
  // Allow a raw visit or invoice id.
  return a.candidates.find((c) => c.visit_id === key) ?? a.overdue.find((o) => o.invoice_id === key) ?? null;
}

export function rowToItem(r: BillingRow): ApprovalItem {
  return r.category === "candidate_unbilled" ? candidateToItem(r) : overdueToItem(r);
}

export interface Trace {
  id: string;
  status: "candidate_unbilled" | "billed_overdue" | "offset" | "billed" | "not_billable" | "unknown";
  visit: SourceRef | null;
  contract: SourceRef | null;
  invoices: SourceRef[];
  explanation: string;
  row?: BillingRow;
  offset?: BillingAnalysis["offsets"][number];
}
