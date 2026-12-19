import { searchCases } from "../backend/live";
import type { Route } from "../router";
import { openCall } from "../voice-call";

// Search (⌘K) over Brévane's own data: people from /api/employees (AI employees first), the visitor's cases and the AI
// employees' threads, company pages from /api/wiki/search, and a few actions. French words also find English pages.

export type Hit = {
  key: string;
  group: "people" | "threads" | "pages" | "actions";
  label: string;
  snippet: string;
  route: Route | null;
  /** An action with no page: run on pick. */
  run?: () => void;
};

type Employee = { id: string; kind: "ai" | "human"; name: string; role?: string; service?: string; site?: string };

const THREAD_OF: Record<string, string> = {
  emp_billing_01: "thread_billing",
  emp_dispatch_01: "thread_dispatch",
  emp_parts_01: "thread_parts",
};

// French words people type, and the English the pages use.
const FR: Record<string, string> = {
  devis: "quote",
  facture: "invoice",
  factures: "invoices",
  relance: "reminder",
  impayé: "overdue",
  impayés: "overdue",
  pièce: "part",
  pièces: "parts",
  piece: "part",
  pieces: "parts",
  technicien: "technician",
  techniciens: "technicians",
  frigo: "refrigeration",
  froid: "refrigeration",
  "chambre froide": "cold room",
  intervention: "visit",
  interventions: "visits",
  planning: "schedule",
  client: "customer",
  clients: "customers",
  agence: "branch",
  stock: "stock",
  tarif: "rate card",
  tarifs: "rate card",
  contrat: "contract",
};

const fold = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");

export function englishOf(text: string): string | null {
  const t = text.trim().toLowerCase();
  if (FR[t]) return FR[t];
  const words = t.split(/\s+/).map((w) => FR[w] ?? w);
  const out = words.join(" ");
  return out !== t ? out : null;
}

let employees: Promise<Employee[]> | null = null;
function allEmployees(): Promise<Employee[]> {
  if (!employees) {
    employees = fetch("/api/employees", { credentials: "include" })
      .then((r) => (r.ok ? r.json() : { employees: [] }))
      .then((j) => (j.employees ?? []) as Employee[])
      .catch(() => {
        employees = null;
        return [];
      });
  }
  return employees;
}

async function wikiHits(q: string): Promise<{ slug: string; title: string; summary?: string }[]> {
  const res = await fetch(`/api/wiki/search?q=${encodeURIComponent(q)}`, { credentials: "include" });
  if (!res.ok) return [];
  return ((await res.json()).hits ?? []) as { slug: string; title: string; summary?: string }[];
}

const ACTIONS: { label: string; words: string; route: Route | null; run?: () => void }[] = [
  { label: "Open approvals", words: "approvals approve ok inbox validation", route: { name: "inbox" } },
  { label: "Ask the company", words: "ask question company brain wiki demander", route: { name: "wiki" } },
  { label: "Hire the parts coordinator", words: "hire parts coordinator embaucher recruter", route: { name: "home" } },
  { label: "Talk to the team", words: "talk call voice speak parler appeler", route: null, run: openCall },
  { label: "Start a new request", words: "new request quote start nouveau demande", route: { name: "new" } },
];

const QUOTE_ID = /^(DV\d{2}-\d{3,6}|Q-\d{4}-[A-Z0-9]+)$/i;

/** Every group's hits for `text`, people first. */
export async function brevaneSearch(text: string): Promise<Hit[]> {
  const q = text.trim();
  if (!q) return [];
  const fq = fold(q);
  const en = englishOf(q);
  const [staff, cases, wikiA, wikiB] = await Promise.all([
    allEmployees(),
    searchCases(q).catch(() => []),
    wikiHits(q).catch(() => []),
    en ? wikiHits(en).catch(() => []) : Promise.resolve([]),
  ]);

  const people: Hit[] = staff
    .filter((e) => fold(`${e.name} ${e.role ?? ""} ${e.service ?? ""} ${e.site ?? ""}`).includes(fq) || (en && fold(`${e.role ?? ""}`).includes(fold(en))))
    .sort((a, b) => Number(b.kind === "ai") - Number(a.kind === "ai"))
    .slice(0, 8)
    .map((e) => ({
      key: `p-${e.id}`,
      group: "people",
      label: e.name,
      snippet: e.kind === "ai" ? `AI employee · ${e.role ?? ""}` : [e.role, e.site].filter(Boolean).join(" · "),
      route:
        e.kind === "ai"
          ? THREAD_OF[e.id]
            ? { name: "job", id: THREAD_OF[e.id] as string }
            : { name: "home" }
          : { name: "team", tab: "org" },
    }));

  const threads: Hit[] = [
    ...cases.map((c) => ({ key: `c-${c.id}`, group: "threads" as const, label: c.title, snippet: c.snippet, route: { name: "job", id: c.id } as Route })),
    ...staff
      .filter((e) => THREAD_OF[e.id] && fold(e.name).includes(fq))
      .map((e) => ({
        key: `t-${e.id}`,
        group: "threads" as const,
        label: `${e.name}'s thread`,
        snippet: e.role ?? "",
        route: { name: "job", id: THREAD_OF[e.id] as string } as Route,
      })),
  ];

  const seen = new Set<string>();
  const pages: Hit[] = [...wikiA, ...wikiB]
    .filter((h) => !seen.has(h.slug) && seen.add(h.slug))
    .slice(0, 8)
    .map((h) => ({ key: `w-${h.slug}`, group: "pages", label: h.title, snippet: h.summary ?? "", route: { name: "wiki", slug: h.slug } }));
  // A historical quote number with no case of its own opens the quotes page.
  if (QUOTE_ID.test(q) && cases.length === 0 && /^DV/i.test(q)) {
    pages.unshift({ key: `quote-${q}`, group: "pages", label: `Quote ${q.toUpperCase()}`, snippet: "In the quotes records", route: { name: "wiki", slug: "topic-quotes" } });
  }

  const actions: Hit[] = ACTIONS.filter((a) => fold(`${a.label} ${a.words}`).includes(fq)).map((a) => ({
    key: `a-${a.label}`,
    group: "actions",
    label: a.label,
    snippet: "",
    route: a.route,
    run: a.run,
  }));

  return [...people, ...threads, ...pages, ...actions];
}
