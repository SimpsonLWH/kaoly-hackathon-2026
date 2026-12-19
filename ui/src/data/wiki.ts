import { useMutation, useQuery } from "../backend/react";
import { ConvexError } from "../backend/values";
import { useEffect, useMemo, useState } from "react";
import type { WikiFact, WikiPage, WikiPageSummary, WikiSection, WikiSource, WikiUpdate } from "../types";
import type { RawEdit } from "../wiki-raw-edit";
import { api, convexClient } from "./backend";

// The company brain (web/app/api/wiki), live: the page list, one page, and the latest findings. The screens keep the
// shapes they were drawn with, so each answer is turned into them here. The brain is built from Brévane's exports,
// documents and interviews; every fact carries its source file and key.
//
// Page types sit in groups. Each group is a page of its own (Branches, Departments, ...) with its pages under it, and
// the company page is the Overview. App slugs use "-" only, so "employee-emp_tom_01" is "employee-emp-tom-01" here.

type PageType =
  | "company"
  | "branch"
  | "department"
  | "source"
  | "document"
  | "interview"
  | "topic"
  | "contradiction"
  | "employee";
type SourceRef = { file: string; key: string; note?: string };
type ApiFact = { id: string; text: string; sources: SourceRef[] };
type ApiRow = { slug: string; type: PageType; title: string; summary: string; employees: string[]; fact_count: number };
type ApiIndex = { built_at: string; export_date: string; count: number; pages: ApiRow[] };
type ProseLine = { text: string; facts: string[] };
type ApiProse = {
  headline: string;
  bullets: ProseLine[];
  why: string;
  said?: ProseLine;
  data?: ProseLine;
  verdict?: string;
  links?: string[];
};
type ApiPage = ApiRow & {
  source_title?: string;
  prose?: ApiProse;
  facts: ApiFact[];
  related: string[];
  tags: string[];
  contradiction?: {
    claim: string;
    claimed_by: string;
    claim_sources: SourceRef[];
    finding: string;
    finding_sources: SourceRef[];
    verdict: string;
  };
};

/** The groups, in sidebar order: the group page's slug, its title, and the line under it. */
export const BRAIN_GROUPS: ReadonlyArray<{ type: PageType; slug: string; title: string; line: string }> = [
  { type: "branch", slug: "branches", title: "Branches", line: "the Paris and Lyon branches" },
  { type: "department", slug: "departments", title: "Departments", line: "who does what across the company" },
  { type: "source", slug: "data-sources", title: "Data sources", line: "the exports the brain reads, file by file" },
  { type: "document", slug: "memos", title: "Memos", line: "minutes, notes, procedures and price lists" },
  { type: "interview", slug: "interviews", title: "Interviews", line: "what fifteen people said about their work" },
  { type: "topic", slug: "topics", title: "Topics", line: "quotes, invoices, planning, stock and more, measured" },
  {
    type: "contradiction",
    slug: "contradictions",
    title: "Contradictions",
    line: "where what people said and what the data shows differ",
  },
  { type: "employee", slug: "ai-employees", title: "AI employees", line: "what each AI employee knows" },
];

const TYPE_LABEL: Record<PageType, string> = {
  company: "Company",
  branch: "Branch",
  department: "Department",
  source: "Data source",
  document: "Memo",
  interview: "Interview",
  topic: "Topic",
  contradiction: "Contradiction",
  employee: "AI employee",
};

const VERDICT: Record<string, string> = {
  contradicted: "Contradicted",
  partly_supported: "Partly supported",
  supported: "Supported",
  not_measurable: "Not measurable",
};

const EMPLOYEE_NAME: Record<string, string> = {
  emp_tom_01: "Tom",
  emp_billing_01: "Billing chaser",
  emp_dispatch_01: "Dispatch",
  emp_parts_01: "Parts",
};

const toApp = (slug: string): string => (slug === "company" ? "overview" : slug.replaceAll("_", "-"));
const groupOf = (type: PageType) => BRAIN_GROUPS.find((g) => g.type === type);

async function getJson<T>(path: string): Promise<T> {
  const res = await fetch(path, { credentials: "include", headers: { accept: "application/json" } });
  if (!res.ok) throw new Error(`${path}: ${res.status}`);
  return (await res.json()) as T;
}

let indexAsk: Promise<ApiIndex> | null = null;
/** The page list, asked once per visit. */
function brainIndex(): Promise<ApiIndex> {
  if (!indexAsk) {
    indexAsk = getJson<ApiIndex>("/api/wiki");
    indexAsk.catch(() => {
      indexAsk = null;
    });
  }
  return indexAsk;
}

const pageAsks = new Map<string, Promise<ApiPage | null>>();
function brainPage(apiSlug: string): Promise<ApiPage | null> {
  let p = pageAsks.get(apiSlug);
  if (!p) {
    p = getJson<ApiPage>(`/api/wiki/${encodeURIComponent(apiSlug)}`).catch(() => null);
    pageAsks.set(apiSlug, p);
  }
  return p;
}

/** The API slug for an app slug, or null when there is no such page. */
export async function apiSlugOf(slug: string): Promise<string | null> {
  const index = await brainIndex();
  if (slug === "overview") return "company";
  return index.pages.find((r) => toApp(r.slug) === slug)?.slug ?? null;
}

/** An API slug as the app writes it. */
export const appSlugOf = toApp;

/** The AI employee a page belongs to, when it is an employee page ("employee-emp-tom-01" -> "emp_tom_01"). */
export async function employeeOf(slug: string): Promise<string | null> {
  const api = await apiSlugOf(slug);
  return api?.startsWith("employee-") ? api.slice("employee-".length) : null;
}

function usePromise<T>(make: () => Promise<T>, key: string): { value: T | undefined; problem: string | null } {
  const [state, setState] = useState<{ key: string; value: T | undefined; problem: string | null }>({
    key,
    value: undefined,
    problem: null,
  });
  useEffect(() => {
    let live = true;
    make()
      .then((value) => live && setState({ key, value, problem: null }))
      .catch(() => live && setState({ key, value: undefined, problem: "The company brain could not be read. Try again." }));
    return () => {
      live = false;
    };
    // biome-ignore lint/correctness/useExhaustiveDependencies: the key names the request
  }, [key]);
  return state.key === key ? state : { value: undefined, problem: null };
}

const builtAt = (index: ApiIndex) => Date.parse(index.built_at) || Date.now();

function summaries(index: ApiIndex): WikiPageSummary[] {
  const at = builtAt(index);
  const out: WikiPageSummary[] = [];
  const company = index.pages.find((r) => r.type === "company");
  out.push({ slug: "overview", title: "Overview", summary: company?.summary ?? "", parent: null, updatedAt: at });
  for (const g of BRAIN_GROUPS) {
    const rows = index.pages.filter((r) => r.type === g.type);
    if (rows.length === 0) continue;
    out.push({ slug: g.slug, title: g.title, summary: g.line, parent: null, updatedAt: at });
    for (const r of rows)
      out.push({
        slug: toApp(r.slug),
        title: r.type === "employee" ? employeeTitle(r) : r.title,
        summary: r.summary,
        parent: g.slug,
        updatedAt: at,
      });
  }
  return out;
}

function employeeTitle(r: { slug: string; title: string }): string {
  const id = r.slug.slice("employee-".length);
  const name = EMPLOYEE_NAME[id];
  return name ? `What ${name} knows` : r.title;
}

/** The pages, for the page tree. Null while loading. */
export function useWikiPages(): { pages: WikiPageSummary[] | null; problem: string | null } {
  const { value, problem } = usePromise(brainIndex, "index");
  return useMemo(() => ({ pages: value ? summaries(value) : null, problem }), [value, problem]);
}

/** Facts as a list, each with its citation marks; the sources numbered in reading order. */
class Citer {
  sources: WikiSource[] = [];
  private seen = new Map<string, number>();
  marks(refs: SourceRef[]): string {
    return refs
      .map((r) => {
        const k = `${r.file}#${r.key}`;
        let n = this.seen.get(k);
        if (n === undefined) {
          this.sources.push({
            label: r.file,
            ref: r.key,
            kind: "file",
            subject: r.file,
            sender: r.note ? `${r.key} · ${r.note}` : r.key,
          });
          n = this.sources.length;
          this.seen.set(k, n);
        }
        return `[${n}]`;
      })
      .join("");
  }
}

// A fact's own words can hold "[" "]" that would read as marks.
const plain = (t: string) => t.replace(/\[(\d{1,3})\]/g, "($1)");

function pageOf(p: ApiPage, index: ApiIndex): WikiPage {
  const at = builtAt(index);
  const cite = new Citer();
  const sections: WikiSection[] = [];
  const c = p.contradiction;
  const pr = p.prose;
  const byId = new Map(p.facts.map((f) => [f.id, f]));
  const known = new Set(index.pages.map((r) => r.slug));
  // A plain line, with the citation marks of the facts it rests on: one mark per source file, at most three, so the
  // line stays readable. Every source of every fact stays cited under "All facts and sources".
  const line = (l: { text: string; facts: string[] }) => {
    const refs = l.facts.flatMap((id) => byId.get(id)?.sources ?? []);
    const byFile = [...new Map(refs.map((r) => [r.file, r] as const)).values()].slice(0, 3);
    return `${plain(l.text)} ${cite.marks(byFile)}`.trim();
  };
  if (pr) {
    if (pr.said && pr.data)
      sections.push({
        id: "said",
        heading: "",
        markdown: [`**Said:** ${line(pr.said)}`, `**Data:** ${line(pr.data)}`, pr.verdict ? `**Verdict:** ${plain(pr.verdict)}` : ""]
          .filter(Boolean)
          .join("\n\n"),
        sources: [],
        manual: false,
      });
    if (pr.bullets.length)
      sections.push({ id: "key", heading: "", markdown: pr.bullets.map((b) => `- ${line(b)}`).join("\n"), sources: [], manual: false });
    if (pr.why) sections.push({ id: "why", heading: "Why it matters", markdown: plain(pr.why), sources: [], manual: false });
    const links = (pr.links ?? []).filter((r) => known.has(r));
    if (links.length)
      sections.push({
        id: "disagree",
        heading: "Where people and data disagree",
        markdown: links.map((r) => `- [[${toApp(r)}]]`).join("\n"),
        sources: [],
        manual: false,
      });
  } else if (c) {
    sections.push({
      id: "claim",
      heading: "What was said",
      markdown: `${plain(c.claim)} ${cite.marks(c.claim_sources)}\n\nSaid by: ${plain(c.claimed_by)}.`,
      sources: [],
      manual: false,
    });
    sections.push({
      id: "finding",
      heading: "What the data shows",
      markdown: `${plain(c.finding)} ${cite.marks(c.finding_sources)}\n\n**Verdict: ${VERDICT[c.verdict] ?? c.verdict}.**`,
      sources: [],
      manual: false,
    });
  }
  // The raw facts: the main text when there is no prose, folded at the bottom when there is.
  const raw = [
    ...(pr && p.source_title && p.type === "source" ? [`- File: ${plain(p.source_title)}`] : []),
    ...(pr && c
      ? [`- Said by ${plain(c.claimed_by)}: ${plain(c.claim)} ${cite.marks(c.claim_sources)}`, `- Data: ${plain(c.finding)} ${cite.marks(c.finding_sources)}`]
      : []),
    ...p.facts.map((f) => `- ${plain(f.text)} ${cite.marks(f.sources)}`),
  ].join("\n");
  sections.push({
    id: "facts",
    heading: pr ? (p.type === "source" ? "Technical details" : "All facts and sources") : c ? "Facts" : "",
    markdown: raw,
    sources: [],
    manual: false,
    ...(pr ? { collapsed: true } : {}),
  });
  // Every section numbers into the page's one source list.
  for (const s of sections) s.sources = cite.sources;
  const facts: WikiFact[] = [
    { key: "Type", value: TYPE_LABEL[p.type] },
    { key: "Facts", value: String(p.facts.length) },
    { key: "Sources", value: String(cite.sources.length) },
    { key: "Built", value: new Date(at).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) },
  ];
  if (c) facts.splice(1, 0, { key: "Verdict", value: VERDICT[c.verdict] ?? c.verdict });
  const group = groupOf(p.type);
  return {
    slug: toApp(p.slug),
    title: p.type === "employee" ? employeeTitle(p) : p.type === "company" ? "Overview" : p.title,
    summary: p.summary,
    parent: group?.slug ?? null,
    updatedAt: at,
    facts,
    sections,
    linksOut: p.related.filter((r) => known.has(r)).map(toApp),
    linksHere: [],
  };
}

/** A group page: its pages, each with its summary. */
function groupPage(slug: string, index: ApiIndex): WikiPage | null {
  const g = BRAIN_GROUPS.find((x) => x.slug === slug);
  if (!g) return null;
  const rows = index.pages.filter((r) => r.type === g.type);
  const facts = rows.reduce((n, r) => n + r.fact_count, 0);
  return {
    slug,
    title: g.title,
    summary: `${rows.length} pages: ${g.line}.`,
    parent: null,
    updatedAt: builtAt(index),
    facts: [
      { key: "Type", value: "Group" },
      { key: "Pages", value: String(rows.length) },
      { key: "Facts", value: String(facts) },
    ],
    sections: [
      {
        id: "pages",
        heading: "",
        markdown: rows.map((r) => `- [[${toApp(r.slug)}]]: ${plain(r.summary)}`).join("\n"),
        sources: [],
        manual: false,
      },
    ],
    linksOut: [],
    linksHere: [],
  };
}

/** One page. `page` is undefined while loading and null when there is no such page. */
export function useWikiPage(slug: string): { page: WikiPage | null | undefined; problem: string | null } {
  const { value, problem } = usePromise(async () => {
    const index = await brainIndex();
    const group = groupPage(slug, index);
    if (group) return group;
    const api = await apiSlugOf(slug);
    if (!api) return null;
    const p = await brainPage(api);
    return p ? pageOf(p, index) : null;
  }, slug);
  return { page: problem ? null : value, problem };
}

/** The latest findings: each contradiction, dated with the build. Null while loading. */
export function useWikiUpdates(_pages: readonly WikiPageSummary[] | null): WikiUpdate[] | null {
  const { value } = usePromise(brainIndex, "index");
  return useMemo(() => {
    if (!value) return null;
    const at = builtAt(value);
    return value.pages
      .filter((r) => r.type === "contradiction")
      .map((r, i) => ({
        id: `${r.slug}-${i}`,
        at,
        page: toApp(r.slug),
        pageTitle: r.title,
        section: null,
        what: `${plain(r.title)}. ${plain(r.summary.charAt(0).toUpperCase() + r.summary.slice(1))}`,
        why: "",
        source: "build",
      }));
  }, [value]);
}

/** Ask the brain (POST /api/wiki/ask): the answer and the facts it cites. */
export type BrainAnswer = {
  answer: string;
  citations: { slug: string; title: string; fact_id?: string; sources: SourceRef[] }[];
};
export async function askBrain(question: string, employee?: string): Promise<BrainAnswer> {
  const res = await fetch("/api/wiki/ask", {
    method: "POST",
    credentials: "include",
    headers: { "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify(employee ? { question, employee } : { question }),
  });
  if (!res.ok) throw new Error(`/api/wiki/ask: ${res.status}`);
  return (await res.json()) as BrainAnswer;
}

export type BrainHit = { slug: string; title: string; type: PageType; summary: string; matched_facts: ApiFact[] };
/** Search the brain (GET /api/wiki/search). */
export async function searchBrain(q: string): Promise<BrainHit[]> {
  const r = await getJson<{ hits: BrainHit[] }>(`/api/wiki/search?q=${encodeURIComponent(q)}`);
  return r.hits ?? [];
}


/** The owner's raw edit of a page: the blocks they changed, each with the version it was showing (convex/wikiSave.ts). */
export async function saveWikiPage(slug: string, edits: RawEdit[]): Promise<void> {
  try {
    await convexClient().mutation(api.wikiSave.save, { slug, edits });
  } catch (err) {
    const code = err instanceof ConvexError ? (err.data as { code?: string } | string | null) : null;
    if (typeof code === "object" && code?.code === "size")
      throw new ConvexError("That is too many changes to save at once.");
    if (typeof code === "object" && code?.code === "long")
      throw new ConvexError("One of the paragraphs is too long. Shorten it and save again.");
    if (typeof code === "object" && (code?.code === "gone" || code?.code === "stale"))
      throw new ConvexError("This page changed while you were editing. Open it again and make your change once more.");
    throw err;
  }
}

export type ParkedItem = { id: string; kind: "recompute_page" | "reprocess"; count: number; attempts: number };

/** Work the memory jobs gave up on: listed in Notes, retried or dismissed by the owner. Null while loading. */
export function useParkedRetries(): {
  items: ParkedItem[] | null;
  retry: (id: string) => Promise<unknown>;
  dismiss: (id: string) => Promise<unknown>;
} {
  const items = useQuery(api.retryParked.mine, {});
  const retry = useMutation(api.retryParked.retry);
  const dismiss = useMutation(api.retryParked.dismiss);
  return {
    items: items === undefined ? null : (items as ParkedItem[]),
    retry: (id) => retry({ id }),
    dismiss: (id) => dismiss({ id }),
  };
}

