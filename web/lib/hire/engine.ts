// The generic hiring engine: template + winning evidence -> job spec -> employee record -> hire event with evidence.
// The Parts coordinator keeps its own hire path (lib/parts/hire.ts: stock match and handoff to Dispatch); the engine
// calls it through `hireParts` so POST /api/hire and the vote hire the same way.
import type { Employee, FeedEvent, Hire, Store } from "../contract";
import { appendFeed } from "../store/events";
import { K } from "../store/keys";
import type { ChokePoint } from "./evidence";
import { TEMPLATES } from "./templates";

export const HK = {
  spec: (id: string) => `hire:spec:${id}`,
  /** Map of employee id -> employee record for roles that are not in the seed roster. */
  employees: "hire:employees",
};

export interface JobSpec {
  employee_id: string;
  name: string;
  role: string;
  role_line: string;
  why: string;
  watches: string;
  first_task: string;
  seat: string;
  choice: ChokePoint["key"];
  evidence: ChokePoint;
  hired_at: string;
}

export type HiredEmployee = Employee & { seat?: string };

export function buildSpec(point: ChokePoint, now: string): JobSpec {
  const t = TEMPLATES[point.key];
  return {
    employee_id: t.employee_id,
    name: t.name,
    role: t.role,
    role_line: `AI · ${t.role}`,
    why: t.why(point),
    watches: t.watches,
    first_task: t.first_task(point),
    seat: t.seat,
    choice: point.key,
    evidence: point,
    hired_at: now,
  };
}

export interface HireOpts {
  now: string;
  /** Runs the Parts coordinator's own hire (stock match, handoff). Required when the winner is parts. */
  hireParts?: () => Promise<unknown>;
}

/** Hire once per role. A repeat call returns the first spec and writes nothing. */
export async function hireFromEvidence(store: Store, point: ChokePoint, o: HireOpts): Promise<{ created: boolean; spec: JobSpec }> {
  const spec = buildSpec(point, o.now);
  const won = await store.setIfAbsent(HK.spec(spec.employee_id), spec);
  if (!won) return { created: false, spec: (await store.get<JobSpec>(HK.spec(spec.employee_id)))! };

  if (point.key === "parts") {
    if (!o.hireParts) throw new Error("parts hire needs hireParts");
    await o.hireParts();
    return { created: true, spec };
  }

  const t = TEMPLATES[point.key];
  const employee: HiredEmployee = {
    id: spec.employee_id, kind: "ai", name: spec.name, role: spec.role, status: "active",
    hired_at: o.now, origin_story: spec.why, service: t.service, seat: spec.seat,
  };
  const all = (await store.get<Record<string, HiredEmployee>>(HK.employees)) ?? {};
  all[employee.id] = employee;
  await store.set(HK.employees, all);

  const hire: Hire = {
    type: "hire", ts: o.now, employee_id: spec.employee_id,
    trigger: { signal: `vote:${point.key}`, evidence: { ...point.numbers, method: point.method }, sources: point.sources },
    story: spec.why,
  };
  await store.push(K.hires, hire);

  const ev: FeedEvent = {
    id: `evt_hire_${spec.employee_id}`, ts: o.now, actor: spec.employee_id, to: [], kind: "hired",
    label: `New hire: ${spec.name} · ${point.headline}`, ref: {}, simulated: false, mode: "live_on_synthetic_data",
    correlation_id: `hire:${spec.employee_id}`, session_id: null, sources: point.sources.slice(0, 20),
  };
  await appendFeed(store, ev);
  return { created: true, spec };
}

/** Employees hired by the engine for roles outside the seed roster. */
export async function hiredEmployees(store: Store): Promise<HiredEmployee[]> {
  return Object.values((await store.get<Record<string, HiredEmployee>>(HK.employees)) ?? {});
}
