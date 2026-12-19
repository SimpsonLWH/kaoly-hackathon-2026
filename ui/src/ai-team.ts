import { type FaceKey, faceKeyOf } from "./agent-mood";
import { api } from "./backend/api";
import { useQuery } from "./backend/react";

// The AI employees home and the sidebar show: the four base employees with their own words, then anyone the hiring
// engine hired (read from /api/employees, shared by every visitor), so a new hire shows up everywhere at once.

export type AiMember = { id: string; face: FaceKey; name: string; role: string; line: string; hiredToday: boolean };

/** One plain line per role the hiring engine can add. */
const HIRE_LINE: Partial<Record<string, string>> = {
  warranty: "Finds warranty credit nobody claimed",
  renewals: "Renews contracts before they end",
};

type ApiEmployee = { id: string; name: string; role: string; status: string; hired_at?: string; service?: string };

export const BASE_AI: AiMember[] = [
  { id: "emp_tom_01", face: "tom", name: "Tom", role: "Repair quotes", line: "Writes repair quotes from the price list", hiredToday: false },
  { id: "emp_billing_01", face: "billing", name: "Billing chaser", role: "Billing", line: "Finds finished work nobody invoiced", hiredToday: false },
  { id: "emp_dispatch_01", face: "dispatch", name: "Dispatch", role: "Scheduling", line: "Books technicians for accepted jobs", hiredToday: false },
  { id: "emp_parts_01", face: "parts", name: "Parts coordinator", role: "Parts", line: "Finds parts for jobs that are stuck", hiredToday: false },
];

const today = (iso: string | undefined) => !!iso && iso.slice(0, 10) === new Date().toISOString().slice(0, 10);

/** Base employees plus every active engine hire that has a face. */
export function aiTeam(list: ApiEmployee[] | null | undefined): AiMember[] {
  const byId = new Map((list ?? []).map((e) => [e.id, e]));
  const base = BASE_AI.map((b) => ({ ...b, hiredToday: today(byId.get(b.id)?.hired_at) && byId.get(b.id)?.status === "active" }));
  const known = new Set(BASE_AI.map((b) => b.id));
  const extra = (list ?? [])
    .filter((e) => !known.has(e.id) && e.status === "active")
    .flatMap((e): AiMember[] => {
      const face = faceKeyOf(e.id) ?? faceKeyOf(e.name);
      if (!face) return [];
      return [{ id: e.id, face, name: e.name, role: e.role, line: HIRE_LINE[face] ?? "AI employee", hiredToday: today(e.hired_at) }];
    });
  return [...base, ...extra];
}

export function useAiTeam(): AiMember[] {
  const list = useQuery(api.kaoly.aiEmployees, {}) as ApiEmployee[] | null | undefined;
  return aiTeam(list);
}
