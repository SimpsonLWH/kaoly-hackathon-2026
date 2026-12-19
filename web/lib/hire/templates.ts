// One template per role the vote can hire. The engine fills each from the winning choke point's numbers.
import type { ChoiceKey, ChokePoint } from "./evidence";

export interface RoleTemplate {
  employee_id: string;
  name: string;
  role: string;
  /** Role title of the manager this employee sits next to on the org chart. */
  seat: string;
  service: string;
  watches: string;
  why: (p: ChokePoint) => string;
  first_task: (p: ChokePoint) => string;
}

const n = (p: ChokePoint, k: string) => Number(p.numbers[k] ?? 0);
const eur = (cents: number) => `€${(cents / 100).toLocaleString("en-GB", { maximumFractionDigits: 0 })}`;

export const TEMPLATES: Record<ChoiceKey, RoleTemplate> = {
  parts: {
    employee_id: "emp_parts_01",
    name: "Parts coordinator",
    role: "Parts coordinator",
    seat: "Responsable logistique et achats",
    service: "Logistique",
    watches: "Planned jobs waiting for a part, against warehouse and van stock.",
    why: (p) => `${n(p, "blocked_jobs")} planned jobs wait for a part, and for ${n(p, "part_in_building")} of them the part is already in the branch warehouse.`,
    first_task: () => "Find the first waiting job whose part is in the warehouse and pass it to Dispatch to book.",
  },
  warranty: {
    employee_id: "emp_warranty_01",
    name: "Warranty claims assistant",
    role: "Warranty claims assistant",
    seat: "Acheteuse pièces et garanties",
    service: "Logistique",
    watches: "Parts fitted on machines still under manufacturer warranty, and whether a claim was filed within 60 days.",
    why: (p) => `${n(p, "unclaimed")} of ${n(p, "eligible")} parts fitted under manufacturer warranty were never claimed. That is ${eur(n(p, "credit_cents"))} of credit left with the manufacturers.`,
    first_task: () => "List the missed claims still inside the 60-day window, soonest deadline first, and draft one claim for the buyer to check.",
  },
  renewals: {
    employee_id: "emp_renewals_01",
    name: "Renewals assistant",
    role: "Renewals assistant",
    seat: "Directrice commerciale",
    service: "Commercial",
    watches: "Maintenance contracts that end unless the customer renews them.",
    why: (p) => `${n(p, "expiring_contracts")} maintenance contracts worth ${eur(n(p, "annual_cents"))} a year reach their renewal date in the next ${n(p, "window_days")} days and need the customer's yes. ${n(p, "already_lapsed")} contracts already ended this way.`,
    first_task: () => "Sort the contracts due for renewal by date and draft a renewal letter for the first one, for the contracts manager to check.",
  },
};
