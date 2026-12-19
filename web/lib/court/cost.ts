// Beat 4: cost assumptions and the €10k approval rule.
// Memo rule (procedure_sauvegarde_2026-10.md line 13): "No investment above €10k without her approval."
// Every line here is an ESTIMATE set by the team. None of these amounts comes from data/.
// The rule is checked on total exposure over the full term, summed across all lines of
// one project, so spend cannot be split into small pieces to stay under the threshold.

export const APPROVAL_THRESHOLD_CENTS = 1_000_000; // €10,000.00

export interface CostLine {
  id: string;
  label: string;
  kind: "one_off" | "monthly";
  amount_cents: number; // HT, integer cents
  estimate: true; // always an estimate in this demo
  basis: string; // where the estimate comes from
}

export interface CostAssumption {
  project: string;
  term_months: number;
  vat_basis: "HT";
  lines: CostLine[];
}

export type CostState = "draft" | "approved_internal" | "escalated_to_administrator";

export interface CostEvaluation {
  project: string;
  term_months: number;
  one_off_cents: number;
  monthly_cents: number;
  total_exposure_cents: number;
  threshold_cents: number;
  over_threshold: boolean;
  allowed_actions: ("approve" | "escalate")[];
  labels: string[];
}

// Pricing: €250 a month per software subscription, three subscriptions (Tom, Billing chaser, Dispatch).
// 3 x €250 x 12 months = €9,000 a year. The Parts coordinator is the next hire and is not in this total.
export const SUBSCRIPTION_MONTHLY_CENTS = 25_000;

export const DEFAULT_COST: CostAssumption = {
  project: "Kaoly software subscriptions (Tom, Billing chaser, Dispatch)",
  term_months: 12,
  vat_basis: "HT",
  lines: [
    { id: "sub_tom", label: "Tom · Repair quotes subscription", kind: "monthly", amount_cents: SUBSCRIPTION_MONTHLY_CENTS, estimate: true,
      basis: "€250 a month per software subscription. Team price, not a signed offer." },
    { id: "sub_billing", label: "Billing chaser subscription", kind: "monthly", amount_cents: SUBSCRIPTION_MONTHLY_CENTS, estimate: true,
      basis: "€250 a month per software subscription. Team price, not a signed offer." },
    { id: "sub_dispatch", label: "Dispatch subscription", kind: "monthly", amount_cents: SUBSCRIPTION_MONTHLY_CENTS, estimate: true,
      basis: "€250 a month per software subscription. Team price, not a signed offer." },
  ],
};

/** Evaluate total exposure. Monthly guesses never stand in for the total. */
export function evaluateCost(c: CostAssumption): CostEvaluation {
  if (!Number.isInteger(c.term_months) || c.term_months < 1) throw new Error("term_months must be a positive integer");
  for (const l of c.lines) {
    if (!Number.isInteger(l.amount_cents) || l.amount_cents < 0) throw new Error(`bad amount on ${l.id}`);
  }
  const one_off_cents = c.lines.filter((l) => l.kind === "one_off").reduce((s, l) => s + l.amount_cents, 0);
  const monthly_cents = c.lines.filter((l) => l.kind === "monthly").reduce((s, l) => s + l.amount_cents, 0);
  const total_exposure_cents = one_off_cents + monthly_cents * c.term_months;
  const over_threshold = total_exposure_cents > APPROVAL_THRESHOLD_CENTS;
  return {
    project: c.project,
    term_months: c.term_months,
    one_off_cents,
    monthly_cents,
    total_exposure_cents,
    threshold_cents: APPROVAL_THRESHOLD_CENTS,
    over_threshold,
    // Over the threshold, the team cannot approve. It can only escalate.
    allowed_actions: over_threshold ? ["escalate"] : ["approve", "escalate"],
    labels: [
      "All amounts are estimates, HT.",
      `Total exposure over ${c.term_months} months, all lines summed. Spend is not split.`,
      over_threshold
        ? "Above €10k: needs the judicial administrator's approval."
        : "Fits under the scenario's €10k figure. Escalation stays available.",
      "No approval from the administrator or the court is claimed.",
    ],
  };
}

export interface CostDecision {
  state: CostState;
  total_exposure_cents: number;
  message: string;
}

export function decideCost(c: CostAssumption, action: "approve" | "escalate"): CostDecision {
  const e = evaluateCost(c);
  if (!e.allowed_actions.includes(action)) {
    throw new Error("Total exposure is above €10k. Approve is not allowed. Escalate to the judicial administrator.");
  }
  if (action === "approve") {
    return { state: "approved_internal", total_exposure_cents: e.total_exposure_cents,
      message: "Approved internally on estimates. Fits under the scenario's €10k figure." };
  }
  return { state: "escalated_to_administrator", total_exposure_cents: e.total_exposure_cents,
    message: "Sent for the judicial administrator's approval. Not approved yet." };
}

export function formatEuros(cents: number): string {
  const sign = cents < 0 ? "-" : "";
  const a = Math.abs(cents);
  const euros = Math.floor(a / 100).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return `${sign}€${euros}.${String(a % 100).padStart(2, "0")}`;
}
