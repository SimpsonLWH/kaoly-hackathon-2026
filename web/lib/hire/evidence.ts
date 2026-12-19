// The three choke points the hire vote offers, each computed from the data. Parts comes from the evidence manifest (built
// from raw rows); missed warranty claims from raw rows (warranty.ts); contract renewals from the contracts index.
// Each gap is a niche no current AI employee covers; the overlap guard drops any gap an active employee already owns.
import type { ContractRec } from "../data/types";
import type { SourceRef } from "../contract";
import { getFact } from "../evidence";
import { warrantyGap } from "./warranty";

export const AS_OF = "2026-12-19";
export const RENEWAL_WINDOW_DAYS = 90;

export type ChoiceKey = "parts" | "warranty" | "renewals";
export const CHOICE_KEYS: ChoiceKey[] = ["parts", "warranty", "renewals"];

/** The niche each gap fills, and the niches the base AI employees already cover. A gap whose niche is covered is dropped. */
export const GAP_NICHE: Record<ChoiceKey, string> = { parts: "parts_stock", warranty: "warranty_claims", renewals: "contract_renewals" };
export const COVERED_NICHES: Record<string, string[]> = {
  emp_tom_01: ["quotes"],
  emp_billing_01: ["overdue_invoices", "unbilled_work"],
  emp_dispatch_01: ["scheduling"],
};

/** Keep only gaps no active AI employee covers. `active` = ids of active AI employees other than the gap's own hire. */
export function withoutOverlap(points: ChokePoint[], active: string[]): ChokePoint[] {
  const covered = new Set(active.flatMap((id) => COVERED_NICHES[id] ?? []));
  return points.filter((p) => !covered.has(GAP_NICHE[p.key]));
}

export interface ChokePoint {
  key: ChoiceKey;
  /** Short headline with the numbers, for the vote card. */
  headline: string;
  /** The role this choke point calls for. */
  role: string;
  numbers: Record<string, number | string>;
  method: string;
  sources: SourceRef[];
}

const euros = (cents: number) => `€${(cents / 100).toLocaleString("en-GB", { maximumFractionDigits: 0 })}`;

function addDays(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Next anniversary of the contract's last renewal (or start) after `asOf`. */
export function nextRenewal(c: Pick<ContractRec, "start" | "last_renewal">, asOf = AS_OF): string | null {
  const base = c.last_renewal ?? c.start;
  if (!base) return null;
  let year = Number(base.slice(0, 4));
  let d = `${year}${base.slice(4)}`;
  while (d <= asOf) d = `${++year}${base.slice(4)}`;
  return d;
}

/** Active contracts that renew only on an explicit yes ("expresse") and reach their renewal date inside the window. */
export function expiringContracts(contracts: ContractRec[], asOf = AS_OF, days = RENEWAL_WINDOW_DAYS) {
  const until = addDays(asOf, days);
  const due = contracts
    .filter((c) => c.status === "actif" && c.renewal === "expresse")
    .map((c) => ({ c, next: nextRenewal(c, asOf) }))
    .filter((x): x is { c: ContractRec; next: string } => x.next !== null && x.next <= until);
  const lapsed = contracts.filter((c) => c.status === "échu non renouvelé").length;
  return {
    count: due.length,
    annual_cents: due.reduce((a, x) => a + (x.c.annual_cents ?? 0), 0),
    lapsed_before: lapsed,
    until,
    ids: due.map((x) => x.c.id),
  };
}

export function chokePoints(contracts: ContractRec[]): ChokePoint[] {
  const parts = getFact("parts_43_15");
  const pd = (parts?.details ?? {}) as Record<string, number>;
  const blocked = Number(pd.awaiting_parts ?? parts?.value ?? 0);
  const inBuilding = Number(pd.in_branch_warehouse_qty_aware ?? 0);
  const w = warrantyGap();
  const exp = expiringContracts(contracts);
  return [
    {
      key: "parts",
      headline: `${blocked} jobs stuck waiting for parts (${inBuilding} have the part in the building)`,
      role: "Parts coordinator",
      numbers: { blocked_jobs: blocked, part_in_building: inBuilding },
      method: parts?.method ?? "Planned jobs with status waiting for a part, matched to branch warehouse stock.",
      sources: (parts?.citations ?? []) as SourceRef[],
    },
    {
      key: "warranty",
      headline: `${w.unclaimed} parts fitted under warranty were never claimed (${euros(w.credit_cents)} credit)`,
      role: "Warranty claims assistant",
      numbers: { unclaimed: w.unclaimed, eligible: w.eligible, credit_cents: w.credit_cents },
      method: w.method,
      sources: w.sources,
    },
    {
      key: "renewals",
      headline: `${exp.count} maintenance contracts end in the next ${RENEWAL_WINDOW_DAYS} days unless renewed (${euros(exp.annual_cents)} a year)`,
      role: "Renewals assistant",
      numbers: { expiring_contracts: exp.count, annual_cents: exp.annual_cents, window_days: RENEWAL_WINDOW_DAYS, already_lapsed: exp.lapsed_before },
      method: `Active contracts with explicit renewal (reconduction = expresse) whose next anniversary of the last renewal (or start) falls between ${AS_OF} and ${exp.until}. Sum of annual price excl. VAT.`,
      sources: exp.ids.slice(0, 20).map((key) => ({ file: "contrats/contrats_maintenance.csv", key })),
    },
  ];
}
