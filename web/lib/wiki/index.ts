import type { SourceRef } from "../contract";
import raw from "../../data/wiki/index.json";
import { WikiSearch } from "./search";
import type { WikiIndex, WikiPage, WikiPageType, WikiSearchHit } from "./types";

export type { WikiFact, WikiIndex, WikiPage, WikiPageType, WikiSearchHit, WikiContradiction } from "./types";

export const AI_EMPLOYEES = {
  emp_tom_01: { name: "Tom", role: "Repair quotes" },
  emp_billing_01: { name: "Billing chaser", role: "Billing" },
  emp_dispatch_01: { name: "Dispatch", role: "Dispatch" },
  emp_parts_01: { name: "Parts coordinator", role: "Parts" },
} as const;
export type AiEmployeeId = keyof typeof AI_EMPLOYEES;

const index = raw as unknown as WikiIndex;
const bySlug = new Map(index.pages.map((p) => [p.slug, p]));
let engine: WikiSearch | null = null;
const searcher = () => (engine ??= new WikiSearch(index.pages));

export function getIndex(): WikiIndex {
  return index;
}

export interface WikiPageListItem { slug: string; type: WikiPageType; title: string; summary: string; employees: string[]; fact_count: number }
export function listPages(filter: { type?: string; employee?: string } = {}): WikiPageListItem[] {
  return index.pages
    .filter((p) => (!filter.type || p.type === filter.type) && (!filter.employee || p.employees.includes(filter.employee)))
    .map((p) => ({ slug: p.slug, type: p.type, title: p.title, summary: p.summary, employees: p.employees, fact_count: p.facts.length }));
}

export function getPage(slug: string): WikiPage | null {
  return bySlug.get(slug) ?? null;
}

export function searchWiki(q: string, opts: { limit?: number; employee?: string; type?: string } = {}): WikiSearchHit[] {
  return searcher().search(q, opts);
}

export interface EmployeeKnowledge {
  employee_id: string;
  name: string;
  role: string;
  summary: string;
  pages: WikiPageListItem[];
  contradictions: { slug: string; title: string; verdict: string; claim: string; finding: string }[];
  key_facts: { page: string; text: string; sources: SourceRef[] }[];
}

/** "What this employee knows": the subset of pages tagged for the employee, contradictions and headline facts. */
export function employeeKnowledge(id: string): EmployeeKnowledge | null {
  const e = AI_EMPLOYEES[id as AiEmployeeId];
  if (!e) return null;
  const mine = index.pages.filter((p) => p.employees.includes(id) && p.type !== "employee");
  const self = bySlug.get(`employee-${id}`);
  return {
    employee_id: id,
    name: e.name,
    role: e.role,
    summary: self?.summary ?? `${e.name} (${e.role})`,
    pages: listPages({ employee: id }).filter((p) => p.type !== "employee"),
    contradictions: mine
      .filter((p) => p.contradiction)
      .map((p) => ({ slug: p.slug, title: p.title, verdict: p.contradiction!.verdict, claim: p.contradiction!.claim, finding: p.contradiction!.finding })),
    key_facts: mine
      .filter((p) => p.type === "topic")
      .flatMap((p) => p.facts.slice(0, 3).map((f) => ({ page: p.slug, text: f.text, sources: f.sources }))),
  };
}
