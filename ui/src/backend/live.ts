// Live answers from the Brévane API (web/app/api), served from the same origin. Every call sends the visitor's
// session cookie (kaoly_sid), so the feed, the counters and the cases are this visitor's own.
//
// A name listed in LIVE_QUERIES is answered here instead of from the fixtures. A fetcher may answer null for
// arguments it does not cover (a fixture thread id), and the fixture then answers as before.

import { confirmed, faceKeyOf, notePending, noteQuote, track } from "../agent-mood";

type Args = Record<string, unknown>;
// biome-ignore lint/suspicious/noExplicitAny: API answers are read field by field.
type Any = any;

async function get(path: string): Promise<Any> {
  const res = await fetch(path, { credentials: "include", headers: { accept: "application/json" } });
  if (!res.ok) throw new Error(`${path}: ${res.status}`);
  return res.json();
}

async function post(path: string, body?: unknown): Promise<Any> {
  const res = await fetch(path, {
    method: "POST",
    credentials: "include",
    headers: { "content-type": "application/json", accept: "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json?.ok === false) throw new Error(json?.error ?? `${path}: ${res.status}`);
  return json;
}

// One request per path per refresh: several queries read the same answer.
let shared = new Map<string, Promise<Any>>();
function once(path: string): Promise<Any> {
  let p = shared.get(path);
  if (!p) {
    p = get(path);
    p.catch(() => shared.delete(path));
    shared.set(path, p);
  }
  return p;
}
/** Forgets the shared answers, so the next read asks the API again. */
export function forgetShared(): void {
  shared = new Map();
}

// ---- Formatting ----

export const eur = (cents: number | null | undefined) =>
  cents === null || cents === undefined
    ? "n/a"
    : (cents / 100).toLocaleString("en-IE", { style: "currency", currency: "EUR" });

const at = (iso: string | undefined) => (iso ? Date.parse(iso) || Date.now() : Date.now());

type Employee = { id: string; kind: "ai" | "human"; name: string; role: string; branch?: string; status: string };

const employees = async (): Promise<Employee[]> => (await once("/api/employees")).employees ?? [];

/** The employees list, or [] when it takes longer than `ms`: a cold /api/employees can take seconds, and a case thread
 * does not wait for it. The 8 s refresh then fills in the names. */
const employeesSoon = (ms: number): Promise<Employee[]> =>
  Promise.race([employees().catch(() => []), new Promise<Employee[]>((r) => setTimeout(() => r([]), ms))]);

const KNOWN: Record<string, string> = { emp_tom_01: "Tom", emp_billing_01: "Billing chaser", emp_dispatch_01: "Dispatch" };

function nameOf(list: Employee[], id: string): string {
  if (id === "customer") return "Customer";
  return list.find((e) => e.id === id)?.name ?? KNOWN[id] ?? (id.startsWith("human:") ? "Technician" : id);
}

const roleLine = (e: Employee) => (e.kind === "ai" ? `AI · ${e.role}` : `Human · ${e.role}`);

const BRANCH: Record<string, string> = { paris: "Paris branch", lyon: "Lyon branch" };

// ---- Team ----

async function members(): Promise<Any[]> {
  const list = await employees();
  const ai = list.filter((e) => e.kind === "ai");
  const humans = list.filter((e) => e.kind === "human");
  return [...ai, ...humans].map((e, i) => ({
    userId: e.id,
    name: e.name,
    email:
      e.kind === "ai"
        ? e.status === "active"
          ? "AI employee, hired"
          : "AI employee, not hired yet"
        : (BRANCH[e.branch ?? ""] ?? e.branch ?? null),
    role: "member",
    roleLabel: roleLine(e),
    joinedAt: Date.now() - i * 60_000,
    pemble: { character: e.kind === "ai" ? "bean" : null, name: roleLine(e) },
  }));
}

// ---- Approvals ----

const KIND_OWNER: Record<string, string> = {
  emp_tom_01: "Tom, Quote Desk",
  emp_billing_01: "Billing chaser",
  emp_dispatch_01: "Dispatch",
};

/** Who owns each pending approval, so the face of the employee whose approval is being sent shows it. */
const approvalOwner = new Map<string, string>();

/** An approval write: its owner works while it is in flight and is happy once the server confirms an approve. */
async function decide(args: Args, action: "approve" | "reject", body: unknown): Promise<unknown> {
  const id = String(args.requestId);
  const owner = faceKeyOf(approvalOwner.get(id));
  const r = await track(owner, post(`/api/approvals/${encodeURIComponent(id)}/${action}`, body));
  if (action === "approve") confirmed(owner);
  return r;
}

/** The pending approvals as the home screen's request cards. Quotes first, then the rest, two at most. */
async function approvalCards(): Promise<Any[]> {
  const items: Any[] = (await once("/api/approvals?state=pending")).items ?? [];
  const pending = items.filter((i) => i.state === "pending");
  for (const i of pending) approvalOwner.set(String(i.id), String(i.owner));
  notePending(pending.map((i) => String(i.owner)));
  pending.sort((a, b) => Number(b.kind === "quote") - Number(a.kind === "quote"));
  return pending.slice(0, 2).map((i) => ({
    requestId: i.id,
    userId: i.owner,
    name: KIND_OWNER[i.owner] ?? i.owner,
    email: null,
    requestedAt: Date.now(),
    teamName: "Brévane",
    approval: {
      title: i.title,
      detail: `${KIND_OWNER[i.owner] ?? i.owner} asks for your approval: ${eur(i.amount_cents)} excl. VAT, ${i.evidence?.length ?? 0} sources cited.`,
      note: i.on_approve,
    },
  }));
}

// ---- Feed ----

type FeedEvent = {
  id: string;
  ts: string;
  actor: string;
  kind: string;
  label: string;
  simulated: boolean;
  mode: string;
  ref?: { case_id?: string };
};

const feed = async (): Promise<FeedEvent[]> => (await once("/api/feed")).events ?? [];

const MODE: Record<string, string> = {
  sandbox: "Sandbox: nothing left the system",
  live_on_synthetic_data: "Live on synthetic data",
  live_email: "Live email",
  historical_replay: "Historical replay",
};

function modeLine(e: { simulated?: boolean; mode?: string }): string {
  const mode = MODE[e.mode ?? ""] ?? e.mode ?? "";
  return e.simulated ? `Simulated. ${mode}` : mode;
}

async function inboxRows(): Promise<Any[]> {
  const [events, list] = await Promise.all([feed(), employees()]);
  return [...events]
    .sort((a, b) => at(b.ts) - at(a.ts))
    .map((e) => ({
      id: e.id,
      family: "other",
      title: e.label,
      body: `${nameOf(list, e.actor)}. ${modeLine(e)}.`,
      trigger: e.kind.replace(/_/g, " "),
      status: "unread",
      tainted: false,
      createdAt: at(e.ts),
      deliveredAt: at(e.ts),
    }));
}

// ---- Cases (Tom's threads) ----

const CASE_KEY = "kaoly-cases";

function rememberedCases(): string[] {
  try {
    return JSON.parse(localStorage.getItem(CASE_KEY) ?? "[]");
  } catch {
    return [];
  }
}

export function rememberCase(id: string): void {
  try {
    localStorage.setItem(CASE_KEY, JSON.stringify([id, ...rememberedCases().filter((c) => c !== id)].slice(0, 10)));
  } catch {
    // Private windows can refuse storage; the feed still names the case.
  }
}

const caseView = async (id: string): Promise<Any | null> => {
  try {
    const view = (await once(`/api/cases/${encodeURIComponent(id)}`)).view ?? null;
    noteQuote(id, view?.quote?.state);
    return view;
  } catch {
    return null;
  }
};

function caseThread(view: Any) {
  const created = at(view.case.created_at);
  const last = Math.max(created, ...(view.events ?? []).map((e: Any) => at(e.ts)));
  return {
    _id: view.case.id,
    _creationTime: created,
    title: `Freezer repair quote, ${view.meta?.case_code ?? view.case.quote_id}`,
    archived: false,
    pinned: true,
    updatedAt: last,
    lastReadAt: Date.now(),
  };
}

/** This visitor's case threads, newest first: the cases the feed names, and the ones opened from this browser. */
async function caseThreads(): Promise<Any[]> {
  const events = await feed().catch(() => [] as FeedEvent[]);
  const ids = new Set<string>(rememberedCases());
  for (const e of events) if (e.ref?.case_id) ids.add(e.ref.case_id);
  const views = (await Promise.all([...ids].map(caseView))).filter(Boolean);
  return views.map(caseThread).sort((a, b) => b.updatedAt - a.updatedAt);
}

function message(threadId: string, id: string, role: "user" | "assistant", text: string, when: number) {
  return { _id: id, _creationTime: when, threadId, role, status: "final", text, createdAt: when, finalAt: when };
}

/** The case's timeline as thread messages, newest first (the paged list's order). */
async function caseMessages(id: string): Promise<Any[]> {
  const [view, list] = await Promise.all([caseView(id), employeesSoon(800)]);
  if (!view) return [];
  const out: Any[] = [];
  for (const m of view.meta?.thread ?? []) {
    const from = nameOf(list, m.from);
    const to = (m.to ?? []).map((t: string) => nameOf(list, t)).join(", ");
    const tag = m.label ?? (m.simulated ? "Simulated" : "");
    const head = `**${from} to ${to}**${tag ? ` · ${tag}` : ""}`;
    out.push(message(id, m.id, m.from === "customer" ? "user" : "assistant", `${head}\n\n${m.text}`, at(m.ts)));
  }
  const q = view.quote;
  if (q) {
    const rows = (q.lines ?? [])
      .map((l: Any) => `| ${l.label} | ${l.qty} | ${eur(l.unit_cents)} | ${l.source?.file ?? "n/a"} |`)
      .join("\n");
    const state = view.approval?.state ?? q.state;
    const text = [
      `**Quote ${q.id}** · ${String(q.state).replace(/_/g, " ")} · ${eur(q.value_cents)} excl. VAT`,
      "",
      "| Line | Qty | Unit | Source |",
      "| --- | --- | --- | --- |",
      rows,
      "",
      `Approval: ${state}. ${state === "pending" ? "Approve or reject it on Home." : ""}`,
      "",
      q.pdf_url ? `[Open the quote PDF](${q.pdf_url})` : "",
    ].join("\n");
    out.push(message(id, `quote_${q.id}`, "assistant", text, at(q.ready_at ?? q.requested_at) + 1));
  }
  const events: Any[] = view.events ?? [];
  if (events.length) {
    const lines = events.map(
      (e) =>
        `- ${new Date(at(e.ts)).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })} ${e.label} (${modeLine(e)})`,
    );
    const last = Math.max(...events.map((e) => at(e.ts)));
    out.push(message(id, `timeline_${id}`, "assistant", `**Timeline**\n\n${lines.join("\n")}`, last + 2));
  }
  return out.sort((a, b) => b.createdAt - a.createdAt);
}

const isCase = (args: Args) => typeof args.threadId === "string" && args.threadId.startsWith("case_");

// ---- The registry ----

/** A live query: a promise of its answer, or null to let the fixture answer these arguments. */
export type LiveFetch = (args: Args) => Promise<unknown> | null;

export const LIVE_QUERIES: Record<string, LiveFetch> = {
  "teams:members": () => members(),
  "teams:membersPage": () => members(),
  "teams:details": async () => {
    const n = (await employees()).length;
    return {
      teamId: "team_northgate",
      name: "Brévane",
      role: "owner",
      abilities: [],
      memberCount: n,
      maxMembers: n,
      autoConnect: true,
      description: "Commercial refrigeration service, Paris and Lyon.",
      color: "#5cc16b",
      logoUrl: null,
    };
  },
  "teams:pendingInvites": async () => [],
  "teamsJoin:listRequestsAwaitingMyReview": () => approvalCards(),
  "inbox:list": () => inboxRows(),
  "inbox:unreadCount": async () => ({ count: (await feed()).length }),
  "kaoly:counter": () => once("/api/counter"),
  "threads:get": (args) => (isCase(args) ? caseView(String(args.threadId)).then((v) => (v ? caseThread(v) : null)) : null),
  "messages:list": (args) => (isCase(args) ? caseMessages(String(args.threadId)) : null),
  "runs:latest": (args) => (isCase(args) ? Promise.resolve(null) : null),
};

/** Live list queries that add to the fixture list rather than replace it. */
export const LIVE_PREPEND: Record<string, () => Promise<unknown[]>> = {
  "threads:list": caseThreads,
  "threads:listPaginated": caseThreads,
};

/** Live writes. Each answers once the API has, and the caller then refreshes every live query. */
export const LIVE_WRITES: Record<string, (args: Args) => Promise<unknown>> = {
  "teamsJoin:approveRequest": (args) => decide(args, "approve", {}),
  "teamsJoin:ignoreRequest": (args) => decide(args, "reject", { reason: "Rejected on Home" }),
  "messages:startThread": (args) => track("tom", tellTom(args)),
};

/** The home composer's words, sent to Tom as a typed turn (POST /api/speech/turn, no voice). A repair request opens this
 * visitor's case, and the app opens its thread. Any other words get Tom's reply as the problem line, and the composer
 * keeps them. */
async function tellTom(args: Args): Promise<{ threadId: string }> {
  const form = new FormData();
  form.append("text", String(args.text ?? ""));
  form.append("speak", "0");
  const res = await fetch("/api/speech/turn", { method: "POST", credentials: "include", body: form });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json?.ok === false) throw new Error(json?.error ?? `/api/speech/turn: ${res.status}`);
  if (!json.case_id) throw new Error(json.reply ?? "Tom needs a few more words about the repair.");
  rememberCase(String(json.case_id));
  return { threadId: String(json.case_id) };
}

/** "Your bakery freezer died. Ask Tom.": opens (or returns) this visitor's case and hands back its id. */
export async function askTom(): Promise<string> {
  const r = await track("tom", post("/api/bakery"));
  const id = String(r.case_id);
  rememberCase(id);
  return id;
}
