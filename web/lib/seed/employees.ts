/**
 * Seed roster: humans from rh/salaries.csv (current staff only) plus the AI employees.
 * Human ids use the matricule for both branches ("human:paris:E021", "human:lyon:E094"),
 * because Lyon initials are not unique (e.g. DDE = E094 and E101).
 */
import type { Employee, Store } from "../contract";
import type { StaffRec } from "../data/types";
import { K } from "../store/keys";
import { hiredEmployees } from "../hire/engine";

export const AI_EMPLOYEES: Employee[] = [
  {
    id: "emp_tom_01", kind: "ai", name: "Tom", role: "Repair quotes", status: "active",
    origin_story: "Reads incoming quote requests, collects missing details, and prepares quotes for human approval.",
  },
  {
    id: "emp_billing_01", kind: "ai", name: "Billing chaser", role: "Billing chaser", status: "active",
    origin_story: "Finds completed work that is not invoiced and overdue invoices, and drafts invoices and reminders for approval.",
  },
  {
    id: "emp_dispatch_01", kind: "ai", name: "Dispatch", role: "Dispatch", status: "active",
    origin_story: "Turns accepted jobs into calendar slots for the right technician.",
  },
  {
    id: "emp_parts_01", kind: "ai", name: "Parts coordinator", role: "Parts coordinator", status: "not_hired",
    origin_story: "Checks parts against store and van stock for upcoming jobs. Hired only when a data signal shows the need.",
  },
];

export function humanId(s: StaffRec): string {
  return `human:${s.branch ?? "paris"}:${s.id}`;
}

/** Current staff (no exit date before `asOf`) as Employees. No emails: never contact people from data/. */
export function humansFromStaff(staff: StaffRec[], asOf = "2026-12-01"): Employee[] {
  return staff
    .filter((s) => !s.end || s.end > asOf)
    .map((s) => ({
      id: humanId(s), kind: "human" as const, name: `${s.first_name} ${s.last_name}`, role: s.role,
      branch: s.branch ?? undefined, source_id: s.id,
      manager_id: s.manager ?? undefined, service: s.service, site: s.site, status: "active" as const, hired_at: s.start ?? undefined,
    }));
}

export function seedRoster(staff: StaffRec[]): Employee[] {
  return [...AI_EMPLOYEES, ...humansFromStaff(staff)];
}

/** Roster with live overrides from the Store (hires, pauses, stats) applied. */
export async function listEmployees(store: Store, staff: StaffRec[]): Promise<Employee[]> {
  const overrides = (await store.get<Record<string, Partial<Employee>>>(K.employeeOverrides)) ?? {};
  const roster = seedRoster(staff).map((e) => (overrides[e.id] ? { ...e, ...overrides[e.id], id: e.id, kind: e.kind } : e));
  // Roles hired by the vote that are not in the seed roster join after the AI employees.
  const known = new Set(roster.map((e) => e.id));
  const hired = (await hiredEmployees(store)).filter((e) => !known.has(e.id));
  return [...roster.filter((e) => e.kind === "ai"), ...hired, ...roster.filter((e) => e.kind === "human")];
}

/** Patch one employee (e.g. hire emp_parts_01). Read-modify-write on one key; fine for demo traffic. */
export async function patchEmployee(store: Store, id: string, patch: Partial<Employee>): Promise<void> {
  const overrides = (await store.get<Record<string, Partial<Employee>>>(K.employeeOverrides)) ?? {};
  overrides[id] = { ...overrides[id], ...patch };
  await store.set(K.employeeOverrides, overrides);
}
