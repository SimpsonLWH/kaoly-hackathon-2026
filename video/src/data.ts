// Every number in the video comes from data/snapshot.json (the live APIs, fetched by scripts/snapshot.mjs).
import snap from "../data/snapshot.json";

type Emp = { id: string; kind: "ai" | "human"; name: string; role: string; service?: string; branch?: string; hired_at?: string };
type Line = { label: string; qty: number; unit_cents: number };

const api = snap.api as unknown as Record<string, any>;

export const employees: Emp[] = api.employees.employees;
export const humans = employees.filter((e) => e.kind === "human");
export const agents = employees.filter((e) => e.kind === "ai");

const caseView = api.case.view;
export const quote = {
  valueCents: caseView.quote.value_cents as number,
  lines: caseView.quote.lines as Line[],
  machine: caseView.meta.machine_type as string,
  request: (caseView.meta.request_text as string).split("\n").filter(Boolean)[1] ?? "",
};

const showcase = api["quotes/waiting"].quotes.find((q: any) => q.showcase);
export const waiting = {
  count: api["quotes/waiting"].quotes.length as number,
  totalCents: api["quotes/waiting"].quotes.reduce((s: number, q: any) => s + q.value_cents, 0) as number,
  showcase: { valueCents: showcase.value_cents as number, ageDays: showcase.age_days as number, work: showcase.work_type_label as string },
};

export const parts = { awaiting: api.parts.awaiting_count as number, inStock: api.parts.in_branch_stock_count as number };

const wiki = api["wiki/contradiction-bill-everything"];
export const billEverything = {
  claim: wiki.contradiction.claim as string,
  claimedBy: wiki.contradiction.claimed_by as string,
  finding: wiki.contradiction.finding as string,
  verdict: wiki.contradiction.verdict as string,
};

const facts: any[] = api.evidence.facts;
export const fact = (id: string) => facts.find((f) => f.id === id);

export const eur = (cents: number) =>
  "€" + (cents / 100).toLocaleString("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const n = (v: number) => v.toLocaleString("en-GB");

export const counter = { pipelineCents: api.counter.all.pipeline as number };
export const ceo = humans.find((h) => !("manager_id" in h) || !(h as { manager_id?: string }).manager_id)!;
export const tomVisits = Number(/over (\d+) similar visits/.exec(quote.lines.map((l) => l.label).join(" "))?.[1] ?? 0);
