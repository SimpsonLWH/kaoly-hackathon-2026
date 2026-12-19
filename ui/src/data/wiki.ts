import { useMutation, useQuery } from "../backend/react";
import { ConvexError } from "../backend/values";
import { useEffect, useMemo, useState } from "react";
import type { WikiFact, WikiPage, WikiPageSummary, WikiSection, WikiSource, WikiUpdate } from "../types";
import type { GlyphName } from "../glyphs";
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


// ---- Group pages: one card per page, with numbers taken from that page's facts only. ----

export type GroupStat = { value: string; label: string };
export type GroupCard = {
  slug: string;
  apiSlug: string;
  title: string;
  line: string;
  stats: GroupStat[];
  kind: string;
  icon: string;
  verdict?: { word: string; tone: "bad" | "good" | "mid" | "none" };
  employees: string[];
  facts: number;
  claim?: ClaimView;
};
/** A claim card: what someone said, the number they gave, and the number the page's facts show. */
export type ClaimView = {
  quote: string;
  by: string;
  said: { value: string; unit: string } | { words: string };
  data: { value: string; unit: string; extra?: string } | null;
  /** Both sides on one scale (same unit): the bar lengths, 0 to 1. */
  bars?: { said: number; data: number };
  /** Shown when there is no data figure: the page's own data line. */
  note?: string;
};
export type BranchRow = { label: string; paris: string; lyon: string; from: { slug: string; title: string }[] };
export type GroupView = {
  slug: string;
  title: string;
  intro: string;
  cards: GroupCard[];
  facts: number;
  sources: number;
  builtAt: number;
  branchRows: BranchRow[];
};

// Never shown: amounts and rates that do not reproduce from the raw data.
const BLOCKED = /656[,.]?411|€656|656\s?k|63[,.]?589|496[,.]?132|19\.4\s?%/;
// Pages whose money amounts do not reproduce with a named method: their cards show no amount.
const NO_AMOUNTS = new Set(["topic-unbilled-work", "contradiction-bill-everything"]);

// A small line icon per page, by what it is about; the page type decides when nothing matches.
const ICON_WORDS: ReadonlyArray<[RegExp, string]> = [
  [/call/, "bell"],
  [/email/, "mail"],
  [/teams/, "chat"],
  [/quote|devis/, "doc"],
  [/invoice|bill|overdue|dso|pay|unbilled|comptes|tresorerie|rates|price|tarif/, "chart"],
  [/visit|planning|roster|booking|first-visit|return|depannage|planification/, "calendar"],
  [/stock|parts|van|warehouse|catalogue|kit|logistique/, "archive"],
  [/warrant|garanties/, "shield"],
  [/contract|conditions/, "checklist"],
  [/crm|customer|commerce/, "user"],
  [/refrigerant|fluides|installed|qualite|qhse/, "sun"],
  [/staff|technician|initials|turnover|organigramme|rh|technique|installation/, "team"],
  [/app|informatique|deploiement/, "monitor"],
  [/profit|finance|direction|codir|sauvegarde/, "briefcase"],
];
const TYPE_ICON: Record<PageType, string> = {
  company: "briefcase",
  branch: "house",
  department: "team",
  source: "folder",
  document: "book",
  interview: "mic",
  topic: "bulb",
  contradiction: "alert",
  employee: "user",
};
const iconOf = (r: { slug: string; type: PageType }) =>
  r.type === "interview" || r.type === "branch" || r.type === "employee"
    ? TYPE_ICON[r.type]
    : (ICON_WORDS.find(([re]) => re.test(r.slug.replace(/^[a-z]+-/, "")))?.[1] ?? TYPE_ICON[r.type]);

// What a data source counts, in plain words.
const SOURCE_NOUN: Record<string, string> = {
  "source-quotes": "quotes",
  "source-contracts": "contracts",
  "source-crm-paris": "customers",
  "source-crm-lyon": "customers",
  "source-invoices-paris": "invoices",
  "source-invoices-lyon": "invoices",
  "source-visits-paris": "visits",
  "source-visits-lyon": "visits",
  "source-planned-visits": "planned visits",
  "source-parts-used": "parts fitted",
  "source-emails": "emails",
  "source-teams": "chat messages",
  "source-installed-base": "machines",
  "source-roster": "roster days",
  "source-staff": "staff records",
  "source-parts-catalogue": "catalogue parts",
  "source-warranty-claims": "warranty claims",
  "source-warehouse-stock": "stock lines",
  "source-van-stock": "van stock lines",
  "source-calls": "calls",
};

const fmt = (n: number) => n.toLocaleString("en-GB");
const NUM = /(€?\d[\d,]*(?:\.\d+)?(?:\s?%)?(?: in \d+)?)/g;
const STOP = new Set(
  "and but so while which that because with when where as is are was were be been have has had got get gets go goes went come comes ends end ended of to a an the it its this their by for on at from up out than only still never after before without in per across every each more less later".split(
    " ",
  ),
);
const squash = (s: string) => s.replace(/[,\s€]/g, "");

/** Up to two numbers a page's own lines state, each kept only when its facts hold the same number. */
function proseStats(p: ApiPage, lines: ProseLine[] = p.prose?.bullets ?? [], max = 2): GroupStat[] {
  const byId = new Map(p.facts.map((f) => [f.id, f]));
  const out: GroupStat[] = [];
  for (const b of lines) {
    if (BLOCKED.test(b.text)) continue;
    const cited = b.facts.map((id) => byId.get(id)).filter((f): f is ApiFact => !!f);
    const pool = squash((cited.length ? cited : p.facts).map((f) => f.text).join(" "));
    for (const m of b.text.matchAll(NUM)) {
      const tok = (m[1] ?? "").trim();
      const before = b.text.slice(0, m.index ?? 0);
      const after = b.text.slice((m.index ?? 0) + (m[0] ?? "").length);
      if (/[:\d]$/.test(before) || /\bto $|-$/.test(before) || /^\s?(to|-|k\b|M\b)/.test(after)) continue;
      if (NO_AMOUNTS.has(p.slug) && tok.startsWith("€")) continue;
      const head = squash(tok.split(" in ")[0] ?? "").replace(/%$/, "");
      if (!head || /^20\d\d$/.test(head) || !pool.includes(head)) continue;
      if (tok.includes(" in ") && !pool.includes(squash(tok.split(" in ")[1] ?? "")) && !/%/.test(pool)) continue;
      const words: string[] = [];
      for (const w of b.text.slice((m.index ?? 0) + (m[0] ?? "").length).trim().split(/\s+/)) {
        const clean = w.replace(/[.,;:!?)]+$/, "");
        if (!/^[A-Za-zÀ-ÿ'-]+$/.test(clean) || STOP.has(clean.toLowerCase())) break;
        words.push(clean);
        if (clean !== w || words.length >= 2) break;
      }
      if (!words.length) continue;
      const label = words.join(" ");
      if (!out.some((s) => s.value === tok || s.label === label)) out.push({ value: tok, label });
      break;
    }
    if (out.length >= max) break;
  }
  return out;
}

/** A contradiction's two numbers: what was said, then what the data shows. */
function claimStats(p: ApiPage): GroupStat[] {
  const said = p.prose?.said ? proseStats(p, [p.prose.said], 1)[0] : undefined;
  const data = p.prose?.data ? proseStats(p, [p.prose.data], 1)[0] : undefined;
  if (!said || !data) return [];
  return [
    { value: said.value, label: `${said.label} claimed` },
    { value: data.value, label: `${data.label} in the data` },
  ];
}

/** The page's own head count, size or row count, read from its structured facts. */
function leadStat(p: ApiPage): GroupStat | null {
  const first = p.facts.find((f) => typeof (f as { value?: unknown }).value === "number" && (f as { unit?: string }).unit === "count");
  const v = first ? (first as unknown as { value: number }).value : null;
  if (v === null || v === 0) return null;
  if (p.type === "source") return SOURCE_NOUN[p.slug] ? { value: fmt(v), label: SOURCE_NOUN[p.slug] as string } : null;
  if (p.type === "department") return { value: fmt(v), label: v === 1 ? "person" : "people" };
  if (p.type === "branch") return { value: fmt(v), label: "staff" };
  return null;
}

const VERDICT_TONE: Record<string, "bad" | "good" | "mid" | "none"> = {
  contradicted: "bad",
  supported: "good",
  partly_supported: "mid",
  not_measurable: "none",
};
const VERDICT_SHORT: Record<string, string> = {
  contradicted: "Contradicted",
  supported: "Supported",
  partly_supported: "Partly",
  not_measurable: "Can't tell",
};

// Per contradiction: the plain quote (when the raw one uses jargon), and where its two numbers sit in the
// claim and finding facts. Every number shown is read out of the page text by these patterns.
type ClaimSpec = {
  quote?: string;
  said: { re: RegExp; unit: string } | { words: string };
  data?: { re: RegExp; unit: string; extra?: RegExp };
};
const CLAIM_SPEC: Record<string, ClaimSpec> = {
  "contradiction-dso": { quote: "Customers pay in about 50 days.", said: { re: /around (\d+) days/, unit: "days" }, data: { re: /DSO ≈ (\d+) days/, unit: "days" } },
  "contradiction-quote-turnaround": { quote: "Quotes used to go out in 2 days.", said: { re: /in (\d+) days/, unit: "days" }, data: { re: /Median request→sent is (\d+) days/, unit: "days" } },
  "contradiction-bill-everything": {
    quote: "I'm sure we bill everything we do.",
    said: { words: "Everything billed" },
    data: { re: /^(\d+) completed/, unit: "visits with no invoice", extra: /(€[\d,]+)(?:\.\d+)? excl\. VAT/ },
  },
  "contradiction-app-invoicing-speed": { quote: "Since the app, Paris invoices go out at D+2.", said: { re: /D\+(\d+) instead/, unit: "days" }, data: { re: /Paris with app (\d+) d/, unit: "days" } },
  "contradiction-chains-pay-late": { said: { re: /(90, 120) days/, unit: "days" }, data: { re: /median (\d+) days/, unit: "days" } },
  "contradiction-lyon-confort-billing": { quote: "We sometimes bill the call-out fee to contract customers.", said: { words: "Sometimes" }, data: { re: /^(\d+) Lyon/, unit: "wrong invoices" } },
  "contradiction-duplicate-initials": { said: { re: /(two) pairs/, unit: "pairs" }, data: { re: /shows (\d+) groups/, unit: "pairs" } },
  "contradiction-technician-turnover": { quote: "Ten technicians left in two years.", said: { re: /(ten) departures/, unit: "left" }, data: { re: /^(\d+) technical/, unit: "left" } },
  "contradiction-first-visit-fix": { quote: "We fix about 80% of breakdowns on the first visit.", said: { re: /about (\d+%)/, unit: "fixed first time" }, data: { re: /Paris completed breakdown visits resolved on the visit: ([\d.]+%)/, unit: "fixed first time" } },
  "contradiction-lyon-return-visits": { said: { words: "Half of Paris" }, data: { re: /Lyon ([\d.]+) vs Paris/, unit: "return visits per breakdown, same as Paris" } },
  "contradiction-monday-missed-calls": { quote: "On Mondays between 8 a.m. and 10 a.m., we lose one call out of three.", said: { re: /(one call out of three)/, unit: "" }, data: { re: /: ([\d.]+%) of \d+ calls unanswered/, unit: "missed" } },
  "contradiction-arrival-time-calls": { quote: "Half of the calls are to find out when the technician is coming.", said: { re: /(Half) of the calls/, unit: "of calls" }, data: { re: /'suivi_intervention' is ([\d.]+%)/, unit: "of tagged calls" } },
  "contradiction-missed-warranties": { quote: "I feel like we miss half of them.", said: { re: /miss (half)/, unit: "missed" }, data: { re: /; ([\d.]+%) of eligible/, unit: "missed", extra: /(€[\d,]+) potential/ } },
  "contradiction-lyon-missing-charges": { said: { re: /(a third) of/, unit: "missing" }, data: { re: /^([\d.]+%) of Lyon/, unit: "missing" } },
  "contradiction-duplicate-customers": { said: { words: "Twice, even three times" }, data: { re: /^(\d+) SIRETs repeat/, unit: "repeated company IDs in Paris" } },
  "contradiction-lyon-profitability": { said: { words: "More profitable" } },
};
const WORD_NUM: Record<string, number> = { half: 50, "a third": 100 / 3, two: 2, ten: 10 };
const numOf = (v: string) => WORD_NUM[v.toLowerCase()] ?? (Number(v.replace(/[^\d.]/g, "")) || NaN);
const shortWho = (s: string) =>
  s.replace(/\s*\([^)]*\)/g, "").split(/[;,]/)[0]!.replace(/\bfield sales rep\b/, "a field sales rep").trim();

function claimOf(p: ApiPage): ClaimView | undefined {
  const c = p.contradiction;
  if (!c) return undefined;
  const spec = CLAIM_SPEC[p.slug];
  const quote = plain(spec?.quote ?? c.claim.split(/(?<=\.)\s/)[0] ?? c.claim);
  let said: ClaimView["said"] = { words: "" };
  if (spec && "re" in spec.said) {
    const m = spec.said.re.exec(c.claim);
    said = m?.[1] ? { value: m[1].replace(", ", "–"), unit: spec.said.unit } : { words: "" };
  } else if (spec && "words" in spec.said) said = { words: spec.said.words };
  let data: ClaimView["data"] = null;
  if (spec?.data) {
    const m = spec.data.re.exec(c.finding);
    const x = spec.data.extra?.exec(c.finding)?.[1];
    if (m?.[1] && !BLOCKED.test(m[1])) data = { value: /^\d{4,}$/.test(m[1]) ? fmt(Number(m[1])) : m[1], unit: spec.data.unit, ...(x ? { extra: x } : {}) };
  }
  let bars: ClaimView["bars"];
  if (data && "value" in said && said.unit === data.unit) {
    const a = numOf(said.value.split("–")[0] ?? "");
    const b = numOf(data.value);
    const top = Math.max(a, b);
    if (top > 0 && Number.isFinite(a) && Number.isFinite(b)) bars = { said: a / top, data: b / top };
  }
  const note = !data && p.prose?.data ? plain(p.prose.data.text) : undefined;
  return { quote, by: shortWho(c.claimed_by), said, data, ...(bars ? { bars } : {}), ...(note ? { note } : {}) };
}

const firstWords = (s: string) => s.toLowerCase().split(/\s+/).slice(0, 2).join(" ");

function cardsOf(pages: ApiPage[]): GroupCard[] {
  const used = new Set<string>();
  return pages.map((p) => {
    // One line per card, and no two cards in a group open the same way: the headline, else the first line that differs.
    const options = [p.prose?.headline, ...(p.prose?.bullets ?? []).map((b) => b.text), p.summary]
      .filter((t): t is string => !!t && !BLOCKED.test(t))
      .map(plain);
    const line = options.find((t) => !used.has(firstWords(t))) ?? options[0] ?? "";
    used.add(firstWords(line));
    const lead = leadStat(p);
    const claim = p.type === "contradiction" ? claimStats(p) : [];
    const stats = (claim.length ? claim : [...(lead ? [lead] : []), ...proseStats(p)]).filter(
      (s, i, all) => all.findIndex((o) => o.value === s.value || o.label === s.label) === i,
    );
    const v = p.contradiction?.verdict;
    return {
      slug: toApp(p.slug),
      apiSlug: p.slug,
      title: p.type === "employee" ? employeeTitle(p) : plain(p.title),
      line,
      stats: stats.slice(0, 2),
      kind: TYPE_LABEL[p.type],
      icon: iconOf(p),
      ...(v ? { verdict: { word: VERDICT_SHORT[v] ?? v, tone: VERDICT_TONE[v] ?? "none" } } : {}),
      employees: p.employees,
      facts: p.facts.length,
      ...(p.contradiction ? { claim: claimOf(p)! } : {}),
    };
  });
}

const factText = (pages: Map<string, ApiPage>, slug: string) => (pages.get(slug)?.facts ?? []).map((f) => f.text);
const pick = (texts: string[], re: RegExp): string | null => {
  for (const t of texts) {
    const m = re.exec(t);
    if (m?.[1]) return m[1];
  }
  return null;
};
const n = (s: string | null) => (s && /^\d+$/.test(s) ? fmt(Number(s)) : s);

/** Paris and Lyon side by side: only rows both pages' facts answer. */
function branchRows(pages: Map<string, ApiPage>): BranchRow[] {
  const titleOf = (slug: string) => plain(pages.get(slug)?.title ?? "");
  const rows: BranchRow[] = [];
  const add = (label: string, paris: string | null, lyon: string | null, slug: string) => {
    const from = (slug === "branch-paris" ? ["branch-paris", "branch-lyon"] : [slug]).filter((x) => pages.has(x));
    if (paris && lyon && from.length) rows.push({ label, paris, lyon, from: from.map((x) => ({ slug: toApp(x), title: titleOf(x) })) });
  };
  const P = factText(pages, "branch-paris");
  const L = factText(pages, "branch-lyon");
  add("Staff", n(pick(P, /^(\d+) active staff/)), n(pick(L, /^(\d+) active staff/)), "branch-paris");
  add("Technicians", n(pick(P, /of which (\d+) in the Technical/)), n(pick(L, /of which (\d+) in the Technical/)), "branch-paris");
  add("Customers on file", n(pick(P, /^(\d+) customer records/)), n(pick(L, /^(\d+) customer records/)), "branch-paris");
  add("Visits in two years", n(pick(P, /^(\d+) historical visits/)), n(pick(L, /^(\d+) historical visits/)), "branch-paris");
  const contracts = (t: string[]) => {
    const c = pick(t, /^(\d+) active maintenance contracts/);
    const v = pick(t, /annual value (€[\d,]+)/);
    return c ? `${n(c)}${v ? ` (${v} a year)` : ""}` : null;
  };
  add("Active contracts", contracts(P), contracts(L), "branch-paris");
  const app = (t: string[]) =>
    t.some((x) => /^Field app used by all/.test(x))
      ? `In use since ${pick(t, /since (\d{1,2} \w+ \d{4})/) ?? "2025"}`
      : t.some((x) => /rollout postponed|not deployed/.test(x))
        ? "Not in use yet"
        : null;
  add("Field app", app(P), app(L), "branch-paris");
  const inv = factText(pages, "topic-invoices");
  add("Days from visit to invoice", pick(inv, /Paris with app (\d+) days/), pick(inv, /Lyon (\d+) days/), "topic-invoices");
  const fix = factText(pages, "topic-first-visit-fix");
  add("Fixed on the first visit", pick(fix, /^Paris: ([\d.]+%)/), pick(fix, /^Lyon: ([\d.]+%)/), "topic-first-visit-fix");
  add(
    "Return visits per breakdown",
    pick(fix, /Return visits per breakdown visit: Paris ([\d.]+)/),
    pick(fix, /Return visits per breakdown visit:.*Lyon ([\d.]+)/),
    "topic-first-visit-fix",
  );
  const od = factText(pages, "topic-overdue");
  const overdue = (city: string) => {
    const m = new RegExp(`^${city}: (\\d+) overdue invoices, (€[\\d,]+)`).exec(od.find((t) => t.startsWith(`${city}:`)) ?? "");
    return m ? `${n(m[1] ?? "")} (${m[2]})` : null;
  };
  add("Overdue invoices", overdue("Paris"), overdue("Lyon"), "topic-overdue");
  const paid = (city: string) => pick(od, new RegExp(`^${city} paid invoices: median (\\d+) days`));
  add("Days to get paid (median)", paid("Paris"), paid("Lyon"), "topic-overdue");
  const st = factText(pages, "topic-stock");
  add("Warehouse parts below reorder", pick(st, /^Gennevilliers: (\d+ of \d+)/), pick(st, /^Vénissieux: (\d+ of \d+)/), "topic-stock");
  const rf = factText(pages, "topic-refrigerant");
  add("Machines missing a refrigerant amount", pick(rf, /^Gennevilliers:.*\(([\d.]+%)\)/), pick(rf, /^Vénissieux:.*\(([\d.]+%)\)/), "topic-refrigerant");
  return rows;
}

const GROUP_INTRO: Record<string, string> = {
  branches: "How the two branches compare on staff, money and service.",
  departments: "Who works where, and which AI employee helps each team.",
  "data-sources": "The exports the brain reads, and how much each one holds.",
  memos: "Minutes, procedures and price lists, each boiled down to one finding.",
  interviews: "Fifteen people on what slows their work down.",
  topics: "Each business question, measured against the data.",
  contradictions: "Where what people said and what the data shows part ways.",
  "ai-employees": "The four AI employees and what each one knows.",
};

const BIG_THREE = ["contradiction-bill-everything", "contradiction-dso", "contradiction-quote-turnaround"];

/** A group page, with every page under it read in full. Undefined while loading, null when there is no such group. */
export function useWikiGroup(slug: string): { view: GroupView | null | undefined; problem: string | null } {
  const { value, problem } = usePromise(async () => {
    const g = BRAIN_GROUPS.find((x) => x.slug === slug);
    if (!g) return null;
    const index = await brainIndex();
    const rows = index.pages.filter((r) => r.type === g.type);
    const extra = g.type === "branch" ? ["topic-invoices", "topic-first-visit-fix", "topic-overdue", "topic-stock", "topic-refrigerant"] : [];
    const read = await Promise.all([...rows.map((r) => r.slug), ...extra].map((s) => brainPage(s)));
    const all = new Map(read.filter((p): p is ApiPage => !!p).map((p) => [p.slug, p]));
    let own = rows.map((r) => all.get(r.slug)).filter((p): p is ApiPage => !!p);
    if (g.type === "contradiction")
      own = [...BIG_THREE.map((s) => own.find((p) => p.slug === s)).filter((p): p is ApiPage => !!p), ...own.filter((p) => !BIG_THREE.includes(p.slug))];
    const sources = new Set(own.flatMap((p) => p.facts.flatMap((f) => f.sources.map((s) => s.file))));
    return {
      slug,
      title: g.title,
      intro: GROUP_INTRO[slug] ?? g.line,
      cards: cardsOf(own),
      facts: own.reduce((sum, p) => sum + p.facts.length, 0),
      sources: sources.size,
      builtAt: builtAt(index),
      branchRows: g.type === "branch" ? branchRows(all) : [],
    } satisfies GroupView;
  }, `group:${slug}`);
  return { view: problem ? null : value, problem };
}

/** The contradictions as cards, biggest first, for Recent updates. */
export function useContradictionCards(): GroupCard[] | null {
  const { view } = useWikiGroup("contradictions");
  return view ? view.cards : null;
}

/** The sidebar icon for a wiki page: each group its own, each page under a group the icon its card shows. */
const GROUP_NAV_ICON: Record<string, GlyphName> = {
  overview: "house",
  "recent-updates": "clock",
  branches: "pin",
  departments: "briefcase",
  "data-sources": "folder",
  memos: "book",
  interviews: "mic",
  topics: "bulb",
  contradictions: "alert",
  "ai-employees": "smile",
};
export function navIconOf(slug: string, parent: string | null): GlyphName | undefined {
  if (!parent) return GROUP_NAV_ICON[slug];
  const g = BRAIN_GROUPS.find((x) => x.slug === parent);
  if (!g) return undefined;
  return iconOf({ slug, type: g.type }) as GlyphName;
}
