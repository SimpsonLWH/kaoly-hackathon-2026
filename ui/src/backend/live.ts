import { hireParts, partsHire, teamActivity, teamAudit } from "./live-team";

// Live answers from the Brévane API (web/app/api), served from the same origin. Every call sends the visitor's
// session cookie (kaoly_sid), so the feed, the counters and the cases are this visitor's own.
//
// A name listed in LIVE_QUERIES is answered here instead of from the fixtures. A fetcher may answer null for
// arguments it does not cover (a fixture thread id), and the fixture then answers as before.

import { confirmed, faceKeyOf, notePending, noteQuote, track } from "../agent-mood";
import { onItsOwn } from "./live-voice";
import { feedSentence } from "./feed-words";
import { plainText, sourceLabel } from "./plain";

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

import { MESSAGES as FIXTURE_MESSAGES, LIVE as FIXTURE_THREADS, UNREAD as FIXTURE_UNREAD } from "./fixtures/threads";
import { archivedOnly, PREF_WRITES, prefs, shownInRecents, unreadIds, withPrefs } from "./live-prefs";
import { answer, run } from "./mock-data";
import {
  actionLink,
  appLink,
  aliasCase,
  aliasedCases,
  caseWords,
  guideMessages,
  pingThread,
  revealBegin,
  revealStart,
  timelineOpen,
  isLocalThread,
  localMessages,
  localThreadDoc,
  localThreadDocs,
  routeRequest,
  sendInThread,
  startRouted,
} from "./live-threads";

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

const KNOWN: Record<string, string> = { emp_tom_01: "Tom", emp_billing_01: "Billing chaser", emp_dispatch_01: "Dispatch", office: "Brévane office" };

function nameOf(list: Employee[], id: string): string {
  if (id === "customer") return "Customer";
  return list.find((e) => e.id === id)?.name ?? KNOWN[id] ?? (id.startsWith("human:") ? "Technician" : id);
}

const roleLine = (e: Employee) => (e.kind === "ai" ? `AI · ${e.role}` : `Human · ${e.role}`);

const BRANCH: Record<string, string> = { paris: "Paris branch", lyon: "Lyon branch" };

// ---- Team ----

async function members(): Promise<Any[]> {
  const [list, parts] = await Promise.all([employees(), partsHire().catch(() => ({ hired: false }))]);
  const ai = list.filter((e) => e.kind === "ai");
  const humans = list.filter((e) => e.kind === "human");
  return [...ai, ...humans].map((e, i) => ({
    userId: e.id,
    name: e.name,
    email:
      e.kind === "ai"
        ? (e.id === "emp_parts_01" ? parts.hired : e.status === "active")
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
  emp_tom_01: "Tom, Repair quotes",
  emp_billing_01: "Billing chaser",
  emp_dispatch_01: "Dispatch",
  emp_parts_01: "Parts coordinator",
  emp_warranty_01: "Warranty claims assistant",
  emp_renewals_01: "Renewals assistant",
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
  // A new hire's plan first (it was just asked for), then quotes, then the rest.
  const isEmail = (i: Any) => i.kind === "quote" && /^Quote \S+ for Email /i.test(String(i.title));
  const rank = (i: Any) => (isEmail(i) ? 3 : i.kind === "plan" ? 2 : i.kind === "quote" ? 1 : 0);
  pending.sort((a, b) => rank(b) - rank(a));
  const shown = pending.slice(0, 2).map((i) => ({ i, card: plainCard(i) }));
  // Two different quotes can share a title: name each by its quote number so the cards differ.
  for (const s of shown) {
    const twin = shown.some((o) => o !== s && o.card.title === s.card.title);
    if (twin && s.i.ref?.quote_id) s.card.title = `${s.card.title} · ${s.i.ref.quote_id}`;
  }
  return shown.map(({ i, card }) => ({
    requestId: i.id,
    userId: i.owner,
    name: KIND_OWNER[i.owner] ?? i.owner,
    email: null,
    requestedAt: Date.now(),
    teamName: "Brévane",
    approval: card,
  }));
}

// Plain words for the home cards: a judge reads who asks, for how much, and that nothing real is sent.
const MACHINE: Record<string, string> = {
  "chambre froide négative": "freezer room repair",
  "chambre froide positive": "cold room repair",
  "congélateur": "freezer repair",
  "vitrine réfrigérée": "display fridge repair",
  "four": "oven repair",
};
const dayMonth = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long" });
const cap = (w: string) => w.charAt(0).toUpperCase() + w.slice(1);

function plainCard(i: Any): { title: string; detail: string; note: string } {
  const who = KIND_OWNER[i.owner]?.replace(/,.*$/, "") ?? i.owner;
  const sources = i.evidence?.length ?? 0;
  const detail = `${who} needs your OK · ${eur(i.amount_cents)} · ${sources} source${sources === 1 ? "" : "s"}`;
  if (i.kind === "quote" && /^Send this \d+-day-old quote/.test(String(i.title))) {
    return { title: String(i.title), detail, note: "On approve: the quote goes to the customer. Dispatch books it once they accept." };
  }
  if (i.kind === "quote") {
    const machine = String(i.title).split(": ").slice(1).join(": ").trim();
    const what = MACHINE[machine.toLowerCase()] ?? (machine ? `${machine} repair` : "repair");
    const byEmail = String(i.on_approve ?? "").startsWith("Tom emails");
    const fromEmail = /^Quote \S+ for Email /i.test(String(i.title));
    if (fromEmail) {
      const thing = cap(machine.split(",")[0]?.trim() || "repair");
      return { title: `Email quote · ${thing} · ${eur(i.amount_cents)} · Approve to send`, detail, note: "On approve: Tom emails the quote to the customer." };
    }
    const forWho = "a bakery";
    return {
      title: `Quote for ${forWho}: ${what}`,
      detail,
      note: byEmail
        ? "On approve: Tom emails the quote to the customer."
        : "On approve: the quote goes to the customer. Dispatch books it once they accept.",
    };
  }
  if (i.kind === "plan") {
    return { title: String(i.title), detail: `${who} · first task · ${sources} rows from the records`, note: String(i.on_approve) };
  }
  if (i.kind === "invoice_draft") {
    const m = /\((\w+), (\d{4}-\d{2}-\d{2})\)/.exec(String(i.title));
    const title = m ? `Invoice never sent: ${cap(m[1] ?? "")} visit, ${dayMonth(m[2] ?? "")}` : "Invoice never sent";
    return { title, detail, note: "On approve: invoice draft is saved for finance." };
  }
  if (i.kind === "reminder") {
    const days = /\((\d+) days overdue\)/.exec(String(i.title))?.[1];
    return {
      title: days ? `Unpaid invoice, ${days} days late: send a reminder` : "Unpaid invoice: send a reminder",
      detail,
      note: "On approve: reminder draft is saved for finance.",
    };
  }
  return { title: String(i.title), detail, note: `On approve: ${String(i.on_approve ?? "the item is marked approved.")}` };
}

// ---- Feed ----

type FeedEvent = {
  id: string;
  ts: string;
  actor: string;
  to?: string[];
  kind: string;
  label: string;
  simulated: boolean;
  mode: string;
  ref?: { case_id?: string };
};

const feed = async (): Promise<FeedEvent[]> => (await once("/api/feed")).events ?? [];


const ACTOR_THREAD: Record<string, string> = {
  emp_billing_01: "thread_billing",
  emp_dispatch_01: "thread_dispatch",
  emp_parts_01: "thread_parts",
};

// The person who acted, in plain words: "You" for the visitor, else the employee's name.
const actorName = (list: Employee[], actor: string) => (actor === "visitor" || actor === "operator" ? "You" : nameOf(list, actor));

// Only rows that open a thread: a feed event with no thread to open is not counted on the bell.
async function inboxRows(): Promise<Any[]> {
  const [events, list] = await Promise.all([feed(), employees()]);
  // A case this visitor cannot open (another visitor's, or gone) falls back to the employee's own thread, so every row opens.
  const caseIds = [...new Set(events.map((e) => e.ref?.case_id).filter((c): c is string => !!c))];
  const openable = new Set(
    (await Promise.all(caseIds.map(async (c) => ((await caseView(c)) ? c : null)))).filter((c): c is string => !!c),
  );
  const target = (e: FeedEvent): string | null => {
    const c = e.ref?.case_id;
    if (c && openable.has(c)) return c;
    const thread = ACTOR_THREAD[e.actor] ?? (e.to ?? []).map((t) => ACTOR_THREAD[t]).find(Boolean);
    if (thread) return thread;
    // Tom has no thread of his own: his page (the inbox opens "emp:<id>" there).
    return e.actor === "emp_tom_01" || (e.to ?? []).includes("emp_tom_01") ? "emp:emp_tom_01" : null;
  };
  return [...events]
    .filter((e) => target(e) !== null)
    .sort((a, b) => at(b.ts) - at(a.ts))
    .map((e) => ({
      id: e.id,
      family: "other",
      title: feedSentence(e.label, actorName(list, e.actor)),
      body: actorName(list, e.actor),
      trigger: e.kind.replace(/_/g, " "),
      status: "unread",
      tainted: false,
      createdAt: at(e.ts),
      deliveredAt: at(e.ts),
      threadId: target(e),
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
  // Deleted from this visitor's Recents: an open thread refreshing must not bring it back.
  if (prefs().removed.includes(id)) return;
  goneCases.delete(id);
  try {
    localStorage.setItem(CASE_KEY, JSON.stringify([id, ...rememberedCases().filter((c) => c !== id)].slice(0, 10)));
  } catch {
    // Private windows can refuse storage; the feed still names the case.
  }
}

function unrememberCase(id: string): void {
  try {
    localStorage.setItem(CASE_KEY, JSON.stringify(rememberedCases().filter((c) => c !== id)));
  } catch {
    // Storage refused: the removed list still hides it.
  }
}

// Cases the API answered 404 for (an old id kept in this browser, or another visitor's case): never asked for again.
const GONE_KEY = "kaoly-cases-gone";
const goneCases = new Set<string>(
  (() => {
    try {
      return JSON.parse(localStorage.getItem(GONE_KEY) ?? "[]") as string[];
    } catch {
      return [];
    }
  })(),
);
function forgetCase(id: string): void {
  goneCases.add(id);
  try {
    localStorage.setItem(GONE_KEY, JSON.stringify([...goneCases].slice(-50)));
    localStorage.setItem(CASE_KEY, JSON.stringify(rememberedCases().filter((c) => c !== id)));
  } catch {
    // Storage refused: the set in memory still stops the polling for this page.
  }
}

const caseView = async (id: string): Promise<Any | null> => {
  if (goneCases.has(id)) return null;
  try {
    const view = (await once(`/api/cases/${encodeURIComponent(id)}`)).view ?? null;
    noteQuote(id, view?.quote?.state);
    return view;
  } catch (e) {
    // A case this tab just opened can answer 404 for a moment while the store catches up: ask again, do not forget it.
    const fresh = revealStart(id);
    if (/: 404$/.test((e as Error).message) && !(fresh !== null && Date.now() - fresh < 60_000)) forgetCase(id);
    return null;
  }
};

/** An email case's subject, from what Tom understood: "Ice machine: no ice production". */
function emailSubject(view: Any): string {
  const t = String(view.approval?.title ?? "").split(": ").slice(1).join(": ").trim();
  const [thing, ...rest] = (t || String(view.meta?.machine_type ?? "Repair request")).split(",");
  const symptom = rest.join(",").trim();
  return `${cap((thing ?? "").trim())}${symptom ? `: ${symptom}` : ""}`;
}

const STATE_WORDS: Record<string, string> = {
  pending: "waiting for your OK", ready_for_review: "ready for your OK", blocked_chasing: "waiting for one detail", approved: "approved",
  rejected: "rejected", sent: "sent", accepted: "accepted by the customer", booked: "booked", triaging: "being prepared", new: "new",
};

function caseThread(view: Any) {
  const created = at(view.case.created_at);
  const last = Math.max(created, ...(view.events ?? []).map((e: Any) => at(e.ts)));
  return {
    _id: view.case.id,
    _creationTime: created,
    origin: view.case.origin,
    title: view.case.origin === "email" ? `✉ ${emailSubject(view)}` : view.case.origin === "manual" ? `Quote never sent: ${view.case.customer_label}` : `${cap(String(view.meta?.machine_label ?? "Repair request").split(" (")[0] ?? "")}${view.meta?.machine_label ? " repair" : ""} · ${new Date(created).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Paris" })}`,
    archived: false,
    pinned: false,
    updatedAt: last,
    lastReadAt: Date.now(),
  };
}

// The employee threads this visitor opened, with when: Recents lists them beside the visitor's cases.
const VISITED_KEY = "kaoly-visited";
function visited(): Record<string, number> {
  try {
    return JSON.parse(localStorage.getItem(VISITED_KEY) ?? "{}") as Record<string, number>;
  } catch {
    return {};
  }
}
function markVisited(id: string): void {
  const now = visited();
  if (now[id]) return;
  try {
    localStorage.setItem(VISITED_KEY, JSON.stringify({ ...now, [id]: Date.now() }));
  } catch {
    // Storage refused: the thread just stays out of Recents.
  }
}

/** Recents: this visitor's own threads (minus the ones deleted or archived from the menu), newest first. */
const recentThreads = async (): Promise<Any[]> => shownInRecents(await visitorThreads());

/** This visitor's own threads only (cases, threads typed in this browser, employee threads opened), newest first. */
async function visitorThreads(): Promise<Any[]> {
  const seen = visited();
  const opened = FIXTURE_THREADS.filter((t) => seen[t._id]).map((t) => ({ ...t, pinned: false, updatedAt: seen[t._id] }));
  // Only cases this browser opened or created: shared feed cases (other visitors') stay out of Recents.
  const mine = new Set(rememberedCases());
  const shownAsCall = aliasedCases();
  // Email cases are shared for the stage: every visitor sees them.
  const cases = (await caseThreads()).filter(
    (t) =>
      !shownAsCall.has(String(t._id)) && (!String(t._id).startsWith("case_") || mine.has(String(t._id)) || t.origin === "email"),
  );
  return [...cases, ...opened].sort((a, b) => b.updatedAt - a.updatedAt);
}

/** This visitor's case threads, newest first: the cases the feed names, and the ones opened from this browser. */
async function caseThreads(): Promise<Any[]> {
  const events = await feed().catch(() => [] as FeedEvent[]);
  const ids = new Set<string>(rememberedCases());
  for (const e of events) if (e.ref?.case_id) ids.add(e.ref.case_id);
  for (const id of goneCases) ids.delete(id);
  const views = (await Promise.all([...ids].map(caseView))).filter(Boolean);
  return [...localThreadDocs(), ...views.map(caseThread).sort((a, b) => b.updatedAt - a.updatedAt)];
}

/** This visitor's case threads whose record mentions `text` (a quote number, a customer, a machine), for search. */
export async function searchCases(text: string): Promise<{ id: string; title: string; snippet: string }[]> {
  const q = text.trim().toLowerCase();
  if (!q) return [];
  const events = await feed().catch(() => [] as FeedEvent[]);
  const ids = new Set<string>(rememberedCases());
  for (const e of events) if (e.ref?.case_id) ids.add(e.ref.case_id);
  for (const id of goneCases) ids.delete(id);
  const views = (await Promise.all([...ids].map(caseView))).filter(Boolean);
  return views
    .filter((v) => JSON.stringify(v).toLowerCase().includes(q))
    .map((v) => {
      const t = caseThread(v);
      const total = v.quote?.value_cents;
      return { id: t._id, title: t.title, snippet: typeof total === "number" ? `Quote ${eur(total)} excl. VAT` : "Repair case" };
    });
}

function message(threadId: string, id: string, role: "user" | "assistant", text: string, when: number) {
  return { _id: id, _creationTime: when, threadId, role, status: "final", text, createdAt: when, finalAt: when };
}

/** The case's timeline as thread messages, newest first (the paged list's order). */
async function caseMessages(id: string): Promise<Any[]> {
  const [view, list] = await Promise.all([caseView(id), employeesSoon(800)]);
  if (!view) return [];
  const out: Any[] = [];
  // The visitor's own words open the thread, above Tom's steps.
  const words = caseWords(id);
  if (words) out.push(message(id, `words_${id}`, "user", `**Call logged by you**\n\n${words}`, at(view.case?.created_at ?? view.quote?.requested_at) - 1));
  for (const m of view.meta?.thread ?? []) {
    // The logged call already opens the thread; do not repeat the same words as a customer message.
    if (words && m.from === "customer" && view.case?.origin !== "email") continue;
    // Chat cases show ONE answer from Tom (the quote card); the technician exchange and the draft move into the folded timeline.
    if (view.case?.origin !== "email") {
      const internal = m.from !== "customer" && !(m.to ?? []).includes("customer");
      const toCustomer = (m.to ?? []).includes("customer");
      if (internal || toCustomer) continue;
    }
    const from = nameOf(list, m.from);
    const to = (m.to ?? []).map((t: string) => nameOf(list, t)).join(", ");
    const tag = plainText(m.label ?? "");
    const byMail = view.case?.origin === "email" && (m.kind === "inbound" || /sent by email/i.test(String(m.label ?? "")));
    const head =
      view.case?.origin === "email" && m.kind === "inbound"
        ? `**✉ ${from} · email to Tom**`
        : m.from === "customer" && view.case?.origin !== "email"
          ? `**Customer request (from the call)**`
          : `**${to ? `${from} to ${to}` : from}**${tag ? ` · ${tag}` : ""}${byMail && !/email/i.test(tag) ? " · Sent by email" : ""}`;
    out.push({
      ...message(id, m.id, m.from === "customer" ? "user" : "assistant", `${head}\n\n${plainText(m.text)}`, at(m.ts)),
      ...(m.from === "customer" ? {} : { agentLabel: from }),
    });
  }
  // A case this tab just opened shows its messages one at a time (about 0.6 s apart), then the quote card.
  const STEP_MS = 600;
  const allEvents: Any[] = (view.events ?? []).filter(
    (e: Any, _i: number, list: Any[]) =>
      !(/marked approved; no email sent/i.test(e.label) && list.some((x: Any) => /approved for sending/i.test(x.label))),
  );
  const q = view.quote;
  if (q && (q.state === "blocked_chasing" || q.state === "new" || q.state === "triaging")) {
    out.push({
      ...message(id, `quote_${id}`, "assistant", `**Waiting for one detail.** Tom asked ${view.meta?.machine_type ? "a question" : "which machine is down"} and will quote as soon as the answer arrives.`, at(q.requested_at) + 1),
      agentLabel: "Tom",
    });
  } else if (q) {
    const rows = (q.lines ?? [])
      .map((l: Any) => `| ${plainText(l.label)} | ${l.qty} | ${eur(l.unit_cents)} | ${l.source_label ?? sourceLabel(l.source?.file)} |`)
      .join("\n");
    const state = view.approval?.state ?? q.state;
    const email = view.case?.origin === "email";
    const hhmm = (iso: string) => new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Paris" });
    const next =
      state === "pending" || q.state === "ready_for_review"
        ? `[${email ? "Approve and email the quote" : "Approve the quote"}](${actionLink(`case-approve:${id}`)}) · [Reject it](${actionLink(`case-reject:${id}`)})`
        : email && q.sent_at && !q.sent_simulated
          ? `Emailed to the customer at ${hhmm(q.sent_at)}. When the customer says yes: [Record the customer's yes](${actionLink(`case-accept:${id}`)})`
          : q.state === "approved" || q.state === "sent"
          ? `When the customer says yes: [Record the customer's yes](${actionLink(`case-accept:${id}`)})`
          : q.state === "accepted" || q.state === "booked"
            ? `The customer said yes. Dispatch has the job: [see Dispatch](${appLink("/job/thread_dispatch")})`
            : "";
    const cover = email ? "" : String((view.meta?.thread ?? []).filter((t: Any) => (t.to ?? []).includes("customer")).slice(-1)[0]?.text ?? "");
    const text = [
      cover ? plainText(cover).replace(/\s*This quote is not a commercial offer\.?/i, "").trim() : "",
      cover ? "" : "",
      `**Quote** · ${STATE_WORDS[q.state] ?? String(q.state).replace(/_/g, " ")} · ${eur(q.value_cents)} excl. VAT`,
      "",
      next,
      "",
      "| Line | Qty | Unit | Source |",
      "| --- | --- | --- | --- |",
      rows,
      "",
      q.pdf_url ? `[Open the quote PDF](${appLink(q.pdf_url)})` : "",
    ].join("\n");
    out.push({ ...message(id, `quote_${q.id}`, "assistant", text, at(q.ready_at ?? q.requested_at) + 1), agentLabel: "Tom" });
  }
  // Order: the call, then each message by time, then the quote card; the folded step list closes the case record.
  const steps = out
    .filter((m) => !String(m._id).startsWith("quote_"))
    .sort((x, y) => x.createdAt - y.createdAt)
    .concat(out.filter((m) => String(m._id).startsWith("quote_")));
  const base = at(view.case?.created_at ?? view.quote?.requested_at);
  steps.forEach((m, i) => {
    m.createdAt = base + i * 10;
    m._creationTime = m.createdAt;
  });
  revealBegin(id);
  const started = revealStart(id);
  const shown = started === null ? steps.length : Math.min(steps.length, Math.floor((Date.now() - started) / STEP_MS) + 1);
  const revealing = shown < steps.length;
  const record = steps.slice(0, shown);
  if (revealing) {
    setTimeout(() => pingThread(id), STEP_MS);
    // Tom keeps thinking until the last message is in.
    record.push({ ...message(id, `thinking_${id}`, "assistant", "", base + shown * 10), status: "streaming", agentLabel: "Tom" });
  } else if (allEvents.length) {
    const open = timelineOpen(id);
    const lines = allEvents.map(
      (e) =>
        `- ${new Date(at(e.ts)).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Paris" })} ${feedSentence(e.label, actorName(list, e.actor))}`,
    );
    const toggle = `[${open ? "Hide timeline" : `Show timeline (${allEvents.length} steps)`}](${actionLink(`toggle-timeline:${id}`)})`;
    record.push(message(id, `timeline_${id}`, "assistant", open ? `${toggle}\n\n${lines.join("\n")}` : toggle, base + steps.length * 10 + 5));
  }
  // Words typed in this thread come after the case record.
  const typed = revealing ? [] : localMessages(id).map((m, i) => ({ ...m, createdAt: Date.now() + i }));
  return [...record, ...typed].sort((a, b) => b.createdAt - a.createdAt);
}

const isCase = (args: Args) => typeof args.threadId === "string" && args.threadId.startsWith("case_");

/** One thread's record: a case, a thread typed in this browser, or null to let the fixture answer. */
const threadDoc = (args: Args): Promise<Any | null> | null =>
  isCase(args)
    ? caseView(String(args.threadId)).then((v) => (v ? caseThread(v) : null))
      : isLocalThread(String(args.threadId))
        ? (() => {
            const alias = aliasCase(String(args.threadId));
            const doc = localThreadDoc(String(args.threadId));
            // A call thread takes its case's title once the case exists.
            return alias
              ? caseView(alias).then((v) => (v && doc ? { ...doc, title: caseThread(v).title } : doc))
              : Promise.resolve(doc);
          })()
        : null;

// ---- The registry ----

/** A live query: a promise of its answer, or null to let the fixture answer these arguments. */
export type LiveFetch = (args: Args) => Promise<unknown> | null;

export const LIVE_QUERIES: Record<string, LiveFetch> = {
  "threads:list": () => recentThreads(),
  "threads:listPaginated": () => recentThreads(),
  "threads:listArchived": async () => archivedOnly(await visitorThreads()),
  "threads:unread": async () => unreadIds(FIXTURE_UNREAD),
  "teams:members": () => members(),
  "teams:membersPage": () => members(),
  "teams:details": async () => {
    const n = (await employees()).length;
    return {
      teamId: "team_northgate",
      name: "Brévane",
      role: "member",
      abilities: ["audit_log.read"],
      memberCount: n,
      maxMembers: n,
      autoConnect: true,
      description: "Commercial refrigeration service, Paris and Lyon.",
      color: "#5cc16b",
      logoUrl: null,
    };
  },
  "teams:pendingInvites": async () => [],
  "teamsJoin:activity": () => teamActivity(),
  "teamsAudit:audit": (args) => teamAudit(args),
  "kaoly:partsHire": () => partsHire(),
  // Every AI employee the API lists (seed roster plus anyone the hiring engine hired), hired or not.
  "kaoly:aiEmployees": async () => (await employees()).filter((e) => e.kind === "ai"),
  "teamsJoin:listRequestsAwaitingMyReview": () => approvalCards(),
  "inbox:list": () => inboxRows(),
  "inbox:unreadCount": async () => ({ count: (await inboxRows()).length }),
  "kaoly:counter": () => once("/api/counter"),
  // The thread details card: no tool runs or session outcomes are recorded for these threads.
  "toolInventory:forRun": async () => [],
  "sessionOutcomes:listForThread": async () => [],
  // Home's "What I can take off your plate today" card: one row per AI employee, the bakery demo first.
  "home:today": async () => ({
    briefOn: true,
    claimedAt: Date.now(),
    rows: HOME_ROWS.map(([id, title, reason]) => ({ id, kind: "task", title, reason })),
  }),
  "threads:get": (args) => {
    const got = threadDoc(args);
    if (got) return got.then((t) => (t ? withPrefs(t) : t));
    // An employee thread renamed in this browser: the fixture record with the new title.
    const fixture = prefs().titles[String(args.threadId)] ? answer("threads:get", args) : null;
    return fixture ? Promise.resolve(withPrefs(fixture)) : null;
  },
  "messages:list": (args) => {
    const id = String(args.threadId ?? "");
    const alias = aliasCase(id);
    if (alias)
      return caseMessages(alias).then((list) => {
        if (list.length) return list;
        // The case is not readable yet: keep the call and Tom thinking on screen, and look again in a second.
        setTimeout(() => pingThread(id), 1000);
        return [...localMessages(id)].sort((a, b) => b.createdAt - a.createdAt);
      });
    if (FIXTURE_THREADS.some((t) => t._id === id)) markVisited(id);
    if (isCase(args) && !rememberedCases().includes(id)) void caseView(id).then((v) => v && rememberCase(id));
    if (isCase(args)) return caseMessages(id);
    // The AI employee threads keep their guide words (the fixture) above the live data.
    const label = { thread_billing: "Billing chaser", thread_dispatch: "Dispatch", thread_parts: "Parts coordinator" }[id];
    return guideMessages(id, () =>
      (FIXTURE_MESSAGES[id] ?? []).map((m) => (m.role === "assistant" && label ? { ...m, agentLabel: label } : m)) as Any,
    );
  },
  "runs:latest": (args) => (isCase(args) || isLocalThread(String(args.threadId)) ? Promise.resolve(null) : null),
  "canDo:onItsOwn": () => onItsOwn(),
};

const HOME_ROWS: [id: string, title: string, reason: string][] = [
  ["home_bakery", "A customer just called: Boulangerie Martin, freezer down.", "Log the call in one line. Tom opens the case, prices it from past repairs and asks you to approve the quote."],
  ["home_billing", "Billing chaser: review finished visits with no invoice", ""],
  ["home_dispatch", "Dispatch: see accepted jobs and their bookings", ""],
  ["home_parts", "Parts coordinator: check jobs blocked waiting for a part", ""],
];

/** A home card row: the bakery row opens Tom's case, the others open their AI employee's thread. */
async function homeAct(id: string): Promise<unknown> {
  if (id === "home_bakery") return { type: "chat", threadId: await askTom() };
  const thread = { home_billing: "thread_billing", home_dispatch: "thread_dispatch", home_parts: "thread_parts" }[id];
  return { type: "chat", threadId: thread };
}

/** Live list queries that add to the fixture list rather than replace it. */
export const LIVE_PREPEND: Record<string, () => Promise<unknown[]>> = {};

/** Live writes. Each answers once the API has, and the caller then refreshes every live query. */
export const LIVE_WRITES: Record<string, (args: Args) => Promise<unknown>> = {
  ...PREF_WRITES,
  // Delete takes the thread out of this visitor's Recents and forgets the case id; the case itself stays on the server.
  "threads:remove": (args) => {
    unrememberCase(String(args.threadId ?? ""));
    return PREF_WRITES["threads:remove"]!(args);
  },
  "teamsJoin:approveRequest": (args) => decide(args, "approve", {}),
  "teamsJoin:ignoreRequest": (args) => decide(args, "reject", { reason: "Rejected on Home" }),
  "messages:startThread": (args) => {
    const text = String(args.text ?? "");
    const who = routeRequest(text);
    const started = startRouted(text, rememberCase);
    return who === "ask" ? started : track(who, started);
  },
  "forYou:act": (args) => (String(args.id).startsWith("home_") ? homeAct(String(args.id)) : Promise.resolve(run("forYou:act", args))),
  "home:claim": async () => ({ ok: true }),
  "messages:send": (args) => sendInThread(String(args.threadId), String(args.text ?? ""), rememberCase),
  "kaoly:hireParts": () => hireParts(),
};

/** "Your bakery freezer died. Ask Tom.": opens (or returns) this visitor's case and hands back its id. */
export async function askTom(): Promise<string> {
  // A fresh request id every click, so each click opens a NEW case instead of reopening the last one.
  const request_id = `cta_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  const r = await track("tom", post("/api/bakery", { text: "Customer called: Boulangerie Martin, their freezer stopped cooling overnight. Quote a repair.", request_id }));
  const id = String(r.case_id);
  rememberCase(id);
  return id;
}
