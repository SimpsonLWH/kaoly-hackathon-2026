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
  collections: {
    employee_id: "emp_collections_01",
    name: "Collections assistant",
    role: "Collections assistant",
    seat: "Responsable comptable",
    service: "Finance",
    watches: "Unpaid invoices past their due date, and how many reminders each one has had.",
    why: (p) => `${n(p, "overdue_invoices").toLocaleString("en-GB")} invoices worth ${eur(n(p, "overdue_cents"))} are past due, and ${n(p, "no_reminder_sent").toLocaleString("en-GB")} of them never had a reminder.`,
    first_task: () => "List the overdue invoices that never had a reminder, largest first, and draft a reminder for the collections officer to check.",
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
