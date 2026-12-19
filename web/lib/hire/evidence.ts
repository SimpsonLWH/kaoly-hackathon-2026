// The three choke points the hire vote offers, each computed from the data. Parts and overdue invoices come from the
// evidence manifest (built from raw rows); contract renewals are computed here from the contracts index.
import type { ContractRec } from "../data/types";
import type { SourceRef } from "../contract";
import { getFact } from "../evidence";

export const AS_OF = "2026-12-19";
export const RENEWAL_WINDOW_DAYS = 90;

export type ChoiceKey = "parts" | "collections" | "renewals";
export const CHOICE_KEYS: ChoiceKey[] = ["parts", "collections", "renewals"];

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
const millions = (cents: number) => `€${(cents / 100_000_000).toFixed(2)}M`;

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
  const overdue = getFact("overdue_1_94m");
  const pd = (parts?.details ?? {}) as Record<string, number>;
  const od = (overdue?.details ?? {}) as Record<string, number>;
  const blocked = Number(pd.awaiting_parts ?? parts?.value ?? 0);
  const inBuilding = Number(pd.in_branch_warehouse_qty_aware ?? 0);
  const overdueCents = Number(overdue?.value ?? 0);
  const overdueCount = Number((od.idf_invoices ?? 0) + (od.lyon_invoices ?? 0));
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
      key: "collections",
      headline: `${millions(overdueCents)} of invoices overdue`,
      role: "Collections assistant",
      numbers: { overdue_cents: overdueCents, overdue_invoices: overdueCount, no_reminder_sent: Number(od.overdue_with_zero_reminders ?? 0) },
      method: overdue?.method ?? "Unpaid invoices past their due date.",
      sources: (overdue?.citations ?? []) as SourceRef[],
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
