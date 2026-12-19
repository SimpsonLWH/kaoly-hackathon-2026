// The threads this browser talks in, wired to the Brévane API:
// - the three AI employee threads (Billing chaser, Dispatch, Parts coordinator) show live data from their APIs,
// - "Ask the company" threads answer from the wiki (POST /api/wiki/ask) with citations,
// - the home composer routes a request to the right AI employee with a fixed keyword list (FR + EN), no model call,
// - action links in a message (approve, reject, accept, hire) call the API.
//
// Words typed in this browser are kept in memory for the session only. The API keeps the real records.

type Any = any;
import { plainText, sourceLabel } from "./plain";
import { partsHire } from "./live-team";
import { faceKeyOf, setTalking, track } from "../agent-mood";
import { streamBrain, streamEmployee, tidyAnswer } from "../data/answer-stream"; // biome-ignore lint/suspicious/noExplicitAny: API answers are read field by field.
type Args = Record<string, unknown>;

async function getJson(path: string): Promise<Any> {
  const res = await fetch(path, { credentials: "include", headers: { accept: "application/json" } });
  if (!res.ok) throw new Error(`${path}: ${res.status}`);
  return res.json();
}

async function postJson(path: string, body: unknown = {}): Promise<Any> {
  const res = await fetch(path, {
    method: "POST",
    credentials: "include",
    headers: { "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify(body),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json?.ok === false) throw new Error(json?.error ?? json?.reason ?? `${path}: ${res.status}`);
  return json;
}

const eur = (cents: number | null | undefined) =>
  cents === null || cents === undefined
    ? "n/a"
    : (cents / 100).toLocaleString("en-IE", { style: "currency", currency: "EUR" });

const origin = () => (typeof location === "undefined" ? "" : location.origin);

/** An app link a message can hold: SafeLink opens it in this tab. */
export const appLink = (path: string) => `${origin()}${path}`;

/** An action link: SafeLink runs the action instead of opening a page. */
export const actionLink = (action: string) => `${origin()}/home#act=${encodeURIComponent(action)}`;

// ---- Who takes a request ----

export type Employee = "tom" | "billing" | "dispatch" | "parts" | "ask";

export const EMPLOYEE_NAME: Record<Employee, string> = {
  tom: "Tom",
  billing: "Billing chaser",
  dispatch: "Dispatch",
  parts: "Parts coordinator",
  ask: "Ask the company",
};

const EMPLOYEE_ID: Record<Employee, string | undefined> = {
  tom: "emp_tom_01",
  billing: "emp_billing_01",
  dispatch: "emp_dispatch_01",
  parts: "emp_parts_01",
  ask: undefined,
};

export const GUIDE_THREAD: Partial<Record<Employee, string>> = {
  billing: "thread_billing",
  dispatch: "thread_dispatch",
  parts: "thread_parts",
};

const RULES: [Employee, RegExp][] = [
  // A clear repair request starts a quote, even when phrased as a question.
  ["tom", /\b(broke|broken|died|dead\b|torn\b|ripped\b|damaged\b|worn out\b|(?:seal|gasket|joint|door|porte|fridge|frigo|freezer|cong[ée]lateur|cold room|chambre froide|cooler|vitrine|saladette|machine|unit|compressor|compresseur|fan|ventilateur|motor|moteur|thermostat|pump|pompe|handle|poign[ée]e|hinge|charni[èe]re|latch|loquet|relay|relais|sensor|sonde|power|cooling)(?:(?:\s+is|'s)|s\s+are)\s+gone\b|(est|sont) mort[es]?\b|cass[ée]e?s?|d[ée]chir[ée]e?s?|ab[îi]m[ée]e?s?|foutu[es]?\b|hors service\b|hs\b|not working|stopped working|not cooling|ne marche|ne fonctionne|en panne|repair (a|an|my|our|the)\b|r[ée]parer (un|une|le|la|mon|ma|notre)|(makes|making|produces) no ice|no (more )?ice\b|plus de gla[çc]|leak(s|ing)?\b|fuit\b|fuite|loud noise|making (a )?noise|bruit|not cold|isn'?t cold|not cooling|ne refroidit|plus de froid|won'?t (start|turn on|close)|need a new (fridge|freezer|saladette|vitrine|ice machine|cold room)|besoin d'une? nouv)/i],
  ["billing", /\b(invo?i?c|invoce|factur|billing|bill\b|billed|unbill|unpaid|impay|overd[ue]+|en retard|relance|reminder|payment|paiement|cash|owe|doivent|chase)/i],
  [
    "dispatch",
    /\b(sch?edul|planning|planif|tech?n?ician|technicien|slot|cr[ée]neau|booking|book\b|r[ée]serv|rendez-vous|calendar|calendrier|dispatch|agenda|double.?book|who is free|qui est libre|move job|d[ée]placer)/i,
  ],
  ["parts", /\b(parts?\b|pi[èe]ces?\b|stock|blocked|bloqu|en attente|warehouse|entrep[oô]t|magasin|spare|reorder|r[ée]appro|seuil|compressors?|door seal|joint de porte)/i],
  // Any other question goes to Ask the company, before Tom's keywords ("how many quotes…?" is not a repair).
  ["ask", /^(?!\s*(?:can|could|would|will) you\b|\s*please\b|\s*(?:pouvez|pourriez|peux|pourrais)[- ])(?:\s*(?:why|how|what|which|who|when|where|do|does|did|is|are|was|were|can|could|should|have|has|pourquoi|comment|combien|quel|quelle|quels|quelles|qui|quand|o[uù]|est-ce|avons-nous|a-t-on|y a-t-il)\b|.*\?\s*$)/i],
  [
    "tom",
    /\b(quote|quotation|devis|repair|r[ée]par|broken|broke|breakdown|panne|freezer|cong[ée]lateur|fridge|frigo|chambre froide|cold room|leak|fuite|not cooling|refroidit|died|en panne)/i,
  ],
];

/** "What's slowing us down?", "Where are we losing money?", "Who should we hire?": the bottleneck cards answer, before
 * any employee's keywords. Same rule as the server router (web/lib/speech/team.ts). */
export const BOTTLENECK_RE =
  /\b(slow(ing)? us down|bottlenecks?|choke ?points?|losing money|lose money|who should we hire|hire (next|someone)|what('?s| is) stuck|(biggest|main|top) (problems?|issues?))\b/i;
export const isBottleneckAsk = (text: string) => BOTTLENECK_RE.test(text);

/** The AI employee a typed request goes to. Nothing matched: Ask the company. */
export function routeRequest(text: string): Employee {
  for (const [who, rule] of RULES) if (rule.test(text)) return who;
  return "ask";
}

// ---- Words typed in this browser ----

type Msg = { _id: string; _creationTime: number; threadId: string; role: "user" | "assistant"; status: "final" | "streaming"; text: string; createdAt: number; finalAt: number; agentLabel?: string };

const local = new Map<string, Msg[]>();
// A call thread opened at once in this tab, and the case the server then made for it.
const caseOf = new Map<string, string>();
/** The case a call thread now shows, once the server made it; null before that or for any other thread. */
export const aliasCase = (threadId: string): string | null => caseOf.get(threadId) ?? null;
/** Cases shown under a call thread of this tab (kept out of Recents so the call is listed once). */
export const aliasedCases = (): Set<string> => new Set(caseOf.values());
let lastSend: { text: string; at: number; threadId: string } | null = null;
// Timelines a visitor opened under a case.
const openTimelines = new Set<string>();
/** Whether the case's step list is open (it starts folded). */
export const timelineOpen = (caseId: string): boolean => openTimelines.has(caseId);
const localThreads = new Map<string, { _id: string; title: string; createdAt: number; updatedAt: number }>();
let seq = 0;

export function liveMessage(threadId: string, id: string, role: "user" | "assistant", text: string, when: number, agentLabel?: string): Msg {
  return { _id: id, _creationTime: when, threadId, role, status: "final", text, createdAt: when, finalAt: when, ...(agentLabel ? { agentLabel } : {}) };
}

function say(threadId: string, role: "user" | "assistant", text: string, agentLabel?: string): Msg {
  const list = local.get(threadId) ?? [];
  seq += 1;
  const m = liveMessage(threadId, `local_${threadId}_${seq}`, role, text, Date.now() + seq, agentLabel);
  list.push(m);
  local.set(threadId, list);
  const t = localThreads.get(threadId);
  if (t) t.updatedAt = Date.now();
  changedLocal(threadId);
  return m;
}

// Whoever shows a thread's messages (the store) hears when a reply in it grows.
const localListeners = new Set<(threadId: string) => void>();
export function onLocalChange(fn: (threadId: string) => void): () => void {
  localListeners.add(fn);
  return () => localListeners.delete(fn);
}
const changedLocal = (threadId: string) => {
  for (const fn of localListeners) fn(threadId);
  // A call thread showing this case hears it too.
  for (const [call, c] of caseOf) if (c === threadId) for (const fn of localListeners) fn(call);
};
/** Asks whoever shows this thread to read its messages again (a case revealing its steps one by one). */
export const pingThread = (threadId: string) => changedLocal(threadId);

// Cases opened from this tab, and when: their steps show one by one as the thread opens, then the quote card.
const revealFrom = new Map<string, number>();
/** When this tab opened the case, for its step-by-step reveal; null for any other case. */
export function revealStart(caseId: string): number | null {
  return revealFrom.get(caseId) ?? null;
}
const revealSeen = new Set<string>();
/** The reveal clock starts when the case is first readable, so no step is skipped while the store catches up. */
export function revealBegin(caseId: string): void {
  if (!revealFrom.has(caseId) || revealSeen.has(caseId)) return;
  revealSeen.add(caseId);
  revealFrom.set(caseId, Date.now());
}

/** A reply that is still being written: empty at first, its text replaced as it grows, then final. */
function sayLive(threadId: string, agentLabel: string) {
  const m = say(threadId, "assistant", "", agentLabel);
  m.status = "streaming";
  return {
    write(text: string) {
      m.text = text;
      changedLocal(threadId);
    },
    end(text: string) {
      m.text = text;
      m.status = "final";
      m.finalAt = Date.now();
      changedLocal(threadId);
    },
  };
}

export const localMessages = (threadId: string): Msg[] => local.get(threadId) ?? [];

/** The "Ask the company" and Tom side threads opened in this browser, newest first. */
export function localThreadDocs(): Any[] {
  return [...localThreads.values()]
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .map((t) => ({ _id: t._id, _creationTime: t.createdAt, title: t.title, archived: false, pinned: false, updatedAt: t.updatedAt, lastReadAt: Date.now() }));
}

export const isLocalThread = (id: string) => localThreads.has(id);
export const localThreadDoc = (id: string) => localThreadDocs().find((t) => t._id === id) ?? null;

function openLocalThread(prefix: string, title: string): string {
  seq += 1;
  const id = `${prefix}_${Date.now().toString(36)}${seq}`;
  localThreads.set(id, { _id: id, title, createdAt: Date.now(), updatedAt: Date.now() });
  return id;
}

const short = (text: string) => (text.length > 48 ? `${text.slice(0, 47)}…` : text);

// ---- Answers ----

const cite = (n: number, title: string) => `[${n}](cite:${n}${title ? ` "${title.replace(/"/g, "'")}"` : ""})`;

/** A wiki answer, written as it arrives (`onText`), with the pages it cites listed under it by title. Each page's
 * source files are its link's hover text, not words on the page. */
async function askCompany(question: string, employee: string | undefined, onText: (text: string) => void): Promise<string> {
  const r = await streamBrain(question, employee, (raw) => onText(plainText(tidyAnswer(raw, [], cite).text)));
  const { text: raw, sources } = tidyAnswer(String(r.answer ?? "No answer."), r.citations ?? [], cite);
  const text = plainText(raw);
  const seen = new Set<string>();
  const list = sources
    .filter((s) => !seen.has(s.slug) && seen.add(s.slug))
    .map((s) => {
      const labels = [...new Set(s.files.map(sourceLabel))];
      return `- [${s.title}](${appLink(`/wiki/${s.slug}`)}${labels.length ? ` "${labels.join(" · ")}"` : ""})`;
    });
  return list.length ? `${text}\n\n**Sources**\n\n${list.join("\n")}` : text;
}

/** Tom, as a typed turn. The case id when the words opened or continued a case. */
// The words a visitor typed to open each case, shown as the case thread's first message. Kept in this browser.
const WORDS_KEY = "kaoly-case-words";
function readWords(): Record<string, string> {
  try {
    return JSON.parse(localStorage.getItem(WORDS_KEY) ?? "{}") as Record<string, string>;
  } catch {
    return {};
  }
}
/** The words that opened this case, when this browser sent them. */
export function caseWords(caseId: string): string | null {
  return readWords()[caseId] ?? null;
}
export function rememberWords(caseId: string, text: string): void {
  try {
    localStorage.setItem(WORDS_KEY, JSON.stringify({ ...readWords(), [caseId]: text.slice(0, 2000) }));
  } catch {
    // Storage refused: the case still opens, without the visitor's words on top.
  }
}

async function tomTurn(text: string, requestId?: string): Promise<{ reply: string; case_id?: string }> {
  const form = new FormData();
  form.append("text", text);
  form.append("speak", "0");
  if (requestId) form.append("request_id", requestId);
  const res = await fetch("/api/speech/turn", { method: "POST", credentials: "include", body: form });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json?.ok === false) throw new Error(json?.error ?? `/api/speech/turn: ${res.status}`);
  return { reply: String(json.reply ?? ""), ...(json.case_id ? { case_id: String(json.case_id) } : {}) };
}

// ---- Bottlenecks and hiring for them ----

type Bottleneck = { key: string; role: string; employee_id: string; number: string; line: string; hired: boolean; doc_id: string | null };

/** The thread the last bottleneck answer went to: a hire from its cards posts the new hire's first document there. */
let bottleneckThread: string | null = null;

export function bottleneckCards(list: Bottleneck[]): string {
  const cards = list.map((b) => {
    const act = b.hired
      ? `Already on the team${b.doc_id ? ` · [Open its first document](${appLink(`/docs/${b.doc_id}`)})` : ""}`
      : `[Hire for this](${actionLink(`askhire:${b.key}`)})`;
    return `**${b.number}** · ${b.role}\n\n${b.line}\n\n${act}`;
  });
  return `Three places where work is stuck, from the records.\n\n${cards.join("\n\n---\n\n")}`;
}

type HireAnswer = { hired: boolean; already_on_team: boolean; role: string; doc: { id: string; title: string; summary: string; approval_id: string; on_approve: string } };

export function docCard(r: HireAnswer): string {
  const head = r.hired ? `${r.role} joined the team and finished a first task.` : `${r.role} is already on the team. Here is its first document.`;
  return `${head}\n\n[${r.doc.title}](${appLink(`/docs/${r.doc.id}`)})\n\n${r.doc.summary}\n\n[Review the plan](${appLink(`/docs/${r.doc.id}`)}) · [Approve the plan](${actionLink(`approve-plan:${r.doc.approval_id}`)})\n\n${r.doc.on_approve}`;
}

async function bottleneckAnswer(threadId: string): Promise<void> {
  bottleneckThread = threadId;
  const reply = sayLive(threadId, "Team");
  try {
    const r = await getJson("/api/askhire");
    reply.end(bottleneckCards(r.bottlenecks ?? []));
  } catch {
    reply.end("I could not read the records just now. Try again in a moment.");
  }
}

/** Hire for one bottleneck. The first document lands in the thread that asked. */
async function hireForBottleneck(key: string): Promise<string> {
  const r = (await postJson("/api/askhire/hire", { role: key })) as HireAnswer;
  if (bottleneckThread) say(bottleneckThread, "assistant", docCard(r), r.role);
  return `${r.hired ? `${r.role} hired.` : "Already on the team."} First document: ${r.doc.title}.`;
}

// ---- Sending ----

/** The home composer: the request goes to the AI employee the keywords name, and its thread opens. */
export async function startRouted(text: string, rememberCase: (id: string) => void): Promise<{ threadId: string }> {
  if (isBottleneckAsk(text)) {
    const id = openLocalThread("ask", short(text));
    say(id, "user", text);
    void bottleneckAnswer(id);
    return { threadId: id };
  }
  const who = routeRequest(text);
  if (who === "tom") {
    // The same words sent again within a few seconds (a double press) stay one case.
    const now = Date.now();
    if (lastSend && lastSend.text === text && now - lastSend.at < 4000) return { threadId: lastSend.threadId };
    // The thread opens at once with the call and Tom thinking; the case takes it over when the server answers.
    const hhmm = new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Paris" });
    const id = openLocalThread("call", `New call · ${hhmm}`);
    lastSend = { text, at: now, threadId: id };
    say(id, "user", `**Call logged by you**\n\n${text}`);
    const thinking = sayLive(id, "Tom");
    thinking.write("Tom is reading the call…");
    void (async () => {
      try {
        // Each send is its own request: the same words sent twice open two cases.
        const turn = await tomTurn(text, crypto.randomUUID());
        if (turn.case_id) {
          revealFrom.set(turn.case_id, Date.now());
          rememberWords(turn.case_id, text);
          rememberCase(turn.case_id);
          caseOf.set(id, turn.case_id);
          const t = localThreads.get(id);
          if (t) t.updatedAt = Date.now();
          // The address follows the case, without a second page change.
          if (typeof window !== "undefined" && location.pathname === `/job/${id}`) history.replaceState(history.state, "", `/job/${turn.case_id}`);
          changedLocal(id);
          return;
        }
        thinking.end(turn.reply || "Tom needs a few more words about the repair.");
        say(id, "assistant", `Quotes drafted and never sent are on [one list](${appLink("/quotes/waiting")}). Pick one and I will work it.`, "Tom");
      } catch (e) {
        thinking.end(`Tom did not answer: ${(e as Error).message}. Try again in a moment.`);
      }
    })();
    return { threadId: id };
  }
  // The thread opens at once; the answer streams into it.
  const guide = GUIDE_THREAD[who];
  if (guide) {
    say(guide, "user", text);
    void answerIn(guide, who, text);
    return { threadId: guide };
  }
  const id = openLocalThread("ask", `Ask the company: ${short(text)}`);
  say(id, "user", text);
  void answerIn(id, "ask", text);
  return { threadId: id };
}

/** Who answers a company question: the AI employee whose domain the words name, else Tom. */
export function answererFor(text: string): Exclude<Employee, "ask"> {
  for (const [who, rule] of RULES) if (who !== "ask" && rule.test(text)) return who;
  return "tom";
}

async function answerIn(threadId: string, asked: Employee, text: string): Promise<void> {
  // A company question is answered by the most relevant AI employee (Tom when none fits).
  const who = asked === "ask" ? answererFor(text) : asked;
  // Billing chaser, Dispatch and Parts coordinator answer from their own data (or hand off), not from the wiki.
  if (asked === "billing" || asked === "dispatch" || asked === "parts") {
    const reply = sayLive(threadId, EMPLOYEE_NAME[asked]);
    try {
      const r = await streamEmployee(EMPLOYEE_ID[asked]!, text, () => {});
      reply.end(String(r.answer ?? ""));
    } catch {
      reply.end("I could not read the records just now. Try again in a moment.");
    }
    return;
  }
  const scope = asked === "ask" && who === "tom" ? undefined : EMPLOYEE_ID[who];
  // The employee's face thinks until the first words, talks while they arrive.
  const face = faceKeyOf(EMPLOYEE_ID[who]) ?? "tom";
  const reply = sayLive(threadId, EMPLOYEE_NAME[who]);
  let first: () => void = () => {};
  void track(face, new Promise<void>((done) => { first = done; }));
  try {
    const answer = await askCompany(text, scope, (t) => {
      first();
      setTalking(face, true);
      reply.write(t);
    });
    reply.end(answer);
  } catch (e) {
    reply.end(`The company wiki did not answer (${(e as Error).message}). Try again in a moment.`);
  } finally {
    first();
    setTalking(face, false);
  }
}

/** The thread composer. A case goes to Tom; an AI employee thread to that employee; any other live thread to Ask the company. */
export async function sendInThread(given: string, text: string, rememberCase: (id: string) => void): Promise<unknown> {
  const threadId = caseOf.get(given) ?? given;
  // A case thread: the words go to Tom for THIS case (new fault detail re-prices the quote; a timing question goes to
  // Dispatch). Never to the company wiki.
  if (threadId.startsWith("case_")) {
    say(threadId, "user", text);
    const reply = sayLive(threadId, "Tom");
    try {
      const r = await track("tom", postJson(`/api/cases/${encodeURIComponent(threadId)}/reply`, { text }));
      const ready = r?.view?.quote?.state === "ready_for_review" && r?.kind !== "dispatch";
      const email = r?.view?.case?.origin === "email";
      const act = ready
        ? `\n\n[${email ? "Approve and email the quote" : "Approve the quote"}](${actionLink(`case-approve:${threadId}`)}) · [Reject it](${actionLink(`case-reject:${threadId}`)})`
        : "";
      reply.end(`${String(r?.reply ?? "Noted for this case.")}${act}`);
    } catch (e) {
      reply.end(`Tom did not answer: ${(e as Error).message}. Try again in a moment.`);
    }
    void import("./store").then((m) => m.refreshLive());
    return { ok: true };
  }
  if (threadId.startsWith("tom_")) {
    say(threadId, "user", text);
    // Tom's face thinks while the turn runs; his reply then shows at a reading pace.
    const reply = sayLive(threadId, "Tom");
    try {
      const turn = await track("tom", tomTurn(text));
      reply.end(turn.reply || "Tom has no reply.");
      if (turn.case_id && turn.case_id !== threadId) {
        rememberCase(turn.case_id);
        say(threadId, "assistant", `This opened a case: [open its thread](${appLink(`/job/${turn.case_id}`)}).`, "Tom");
      }
    } catch (e) {
      reply.end(`Tom did not answer: ${(e as Error).message}.`);
    }
    return { ok: true };
  }
  const who = (Object.entries(GUIDE_THREAD).find(([, id]) => id === threadId)?.[0] as Employee | undefined) ?? "ask";
  say(threadId, "user", text);
  if (isBottleneckAsk(text)) {
    void bottleneckAnswer(threadId);
    return { ok: true };
  }
  void answerIn(threadId, who, text);
  return { ok: true };
}

/** Whether the thread composer of this thread is wired to the API. */
export const isWiredThread = (id: string) =>
  id.startsWith("case_") || isLocalThread(id) || Object.values(GUIDE_THREAD).includes(id);

// ---- The AI employee threads' live data ----

const tableCell = (s: unknown) => String(s ?? "").replace(/\|/g, "/").replace(/\n/g, " ");

async function billingMessages(threadId: string): Promise<Msg[]> {
  const r = await getJson("/api/billing/candidates?limit=8");
  const items: Any[] = r.items ?? [];
  const rows = items.map(({ item, row }) => {
    const state = item.state ?? "pending";
    const act =
      state === "pending"
        ? `[Approve](${actionLink(`approve:${item.id}`)}) · [Reject](${actionLink(`reject:${item.id}`)})`
        : state;
    return `| ${tableCell(row?.visit_id ?? item.id)} | ${tableCell(row?.branch)} | ${tableCell(row?.visit_date)} | ${eur(item.amount_cents)} | ${act} |`;
  });
  const t = r.totals ?? {};
  const c = r.counts ?? {};
  const text = [
    `**Finished visits with no invoice** (export of ${r.snapshot_date})`,
    "",
    `${c.candidates ?? r.total} finished visits were never invoiced: about ${eur(t.candidate_cents)}. ${c.overdue ?? "?"} sent invoices are unpaid and late: ${eur(t.overdue_ttc_cents)}.`,
    "",
    "| Visit | Branch | Date | Amount | Decision |",
    "| --- | --- | --- | --- | --- |",
    ...rows,
    "",
    "On approve: invoice draft is saved for finance. No invoice or email goes to the customer. Amounts are estimates to check, not cash in the bank.",
    "",
    `Want to check one job? [Ask me: was this billed?](${appLink("/billing/check")})`,
  ].join("\n");
  return [liveMessage(threadId, "live_billing", "assistant", text, Date.now() - 1000, "Billing chaser")];
}

// The server stores the real booked day (web/lib/dispatch/consume.ts realDay). Show it exactly as stored.
function plainDay(date: string): string {
  const booked = new Date(`${date}T12:00:00Z`);
  return Number.isNaN(booked.getTime())
    ? "a day still to confirm"
    : booked.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}
const SLOT: Record<string, string> = { matin: "morning", "apres-midi": "afternoon", "après-midi": "afternoon", am: "morning", pm: "afternoon" };
const plainSlot = (slot: string) => SLOT[String(slot).toLowerCase()] ?? String(slot);

type DispatchData = { jobs: string[]; doubles: { jobs: number; groups: number }; booked: number };

async function dispatchData(): Promise<DispatchData> {
  const r = await getJson("/api/dispatch");
  const handoffs: Any[] = r.handoffs ?? [];
  const calendar: Any[] = r.calendar ?? [];
  let booked = 0;
  const jobs = handoffs.map((h, i) => {
    const slot = calendar.find((c) => c.created_from_handoff === h.id);
    if (slot) booked += 1;
    const where = slot ? `booked for ${plainDay(slot.date)}, ${plainSlot(slot.slot)}` : h.consumed_at ? "handled" : "waiting for a slot";
    return `- Job ${i + 1}: ${where}`;
  });
  const d = r.double_bookings ?? {};
  return { jobs, doubles: { jobs: d.jobs ?? 0, groups: d.groups ?? 0 }, booked };
}

async function dispatchMessages(threadId: string): Promise<Msg[]> {
  const { jobs, doubles } = await dispatchData();
  const text = [
    "**Accepted jobs and their bookings**",
    "",
    jobs.length ? jobs.join("\n") : "No accepted job yet. When a customer accepts a quote in a Tom thread, the job comes here and I book the next free technician slot.",
    "",
    `In the current planning, ${doubles.jobs} jobs are double-booked (${doubles.groups} clashes).`,
    "",
    "Bookings stay in the Kaoly planning. No message goes to a technician.",
  ].join("\n");
  return [liveMessage(threadId, "live_dispatch", "assistant", text, Date.now() - 1000, "Dispatch")];
}

async function partsMessages(threadId: string): Promise<Msg[]> {
  const [parts, hire0] = await Promise.all([getJson("/api/parts"), partsHire().catch(() => ({ hired: false, at: null }))]);
  const hire = hire0.hired
    ? `Hired${hire0.at ? ` on ${new Date(hire0.at).toISOString().slice(0, 10)}` : ""}. The hire and its handoff to Dispatch are in the [team activity](${appLink("/team")}).`
    : `Not hired yet in this session. [Hire the parts coordinator](${actionLink("hire:emp_parts_01")})`;
  const rows = (parts.matches ?? []).slice(0, 8).map(
    (m: Any) => `| ${tableCell(m.planif_id)} | ${tableCell(m.date)} | ${tableCell(m.agence)} | ${tableCell(m.part_label ?? m.part_ref)} | ${tableCell(m.label)} |`,
  );
  const text = [
    "**Jobs blocked waiting for a part**",
    "",
    hire,
    "",
    `${parts.awaiting_count} planned jobs (${parts.window?.from} to ${parts.window?.to}) wait for a part. For ${parts.in_branch_stock_count} of them the branch warehouse stock record lists the part; ${parts.no_stock_count} have no stock row.`,
    "",
    "| Job | Date | Branch | Part | Stock |",
    "| --- | --- | --- | --- | --- |",
    ...rows,
    "",
    String(parts.caveat ?? ""),
  ].join("\n");
  return [liveMessage(threadId, "live_parts", "assistant", text, Date.now() - 1000, "Parts coordinator")];
}

const GUIDE_DATA: Record<string, (id: string) => Promise<Msg[]>> = {
  thread_billing: billingMessages,
  thread_dispatch: dispatchMessages,
  thread_parts: partsMessages,
};

// A streaming reply asks for the thread's messages many times a second; the employee's live data is read again at
// most every 5 seconds.
const guideCache = new Map<string, { at: number; p: Promise<Msg[]> }>();
function cachedGuide(threadId: string, data: (id: string) => Promise<Msg[]>): Promise<Msg[]> {
  const hit = guideCache.get(threadId);
  if (hit && Date.now() - hit.at < 5000) return hit.p;
  const p = data(threadId);
  guideCache.set(threadId, { at: Date.now(), p });
  p.catch(() => guideCache.delete(threadId));
  return p;
}

/** An AI employee thread or a local thread: its messages, newest first. Null for any other thread. */
export function guideMessages(threadId: string, intro: () => Msg[]): Promise<Msg[]> | null {
  const data = GUIDE_DATA[threadId];
  if (!data && !isLocalThread(threadId)) return null;
  return (async () => {
    const live = data ? await cachedGuide(threadId, data).catch((e) => [liveMessage(threadId, "live_err", "assistant", `The API did not answer: ${(e as Error).message}.`, Date.now() - 1000)]) : [];
    // Typed words come after the live data.
    const typed = localMessages(threadId).map((m, i) => ({ ...m, createdAt: Date.now() + i, _creationTime: Date.now() + i }));
    return [...intro(), ...live, ...typed].sort((a, b) => b.createdAt - a.createdAt);
  })();
}

// ---- Action links ----

/** Runs one action link ("approve:<approval id>", "reject:<approval id>", "case-approve:<case id>", "case-reject:<case id>",
 * "case-accept:<case id>", "hire:<employee id>"). Answers a line that says what happened. */
export async function runAction(action: string): Promise<string> {
  const [verb, ...rest] = action.split(":");
  const id = encodeURIComponent(rest.join(":"));
  switch (verb) {
    case "approve":
      await postJson(`/api/approvals/${id}/approve`, {});
      return "Approved. The draft is saved for finance.";
    case "reject":
      await postJson(`/api/approvals/${id}/reject`, { reason: "Rejected in thread" });
      return "Rejected.";
    case "toggle-timeline": {
      const caseId = decodeURIComponent(id);
      if (openTimelines.has(caseId)) openTimelines.delete(caseId);
      else openTimelines.add(caseId);
      changedLocal(caseId);
      return "";
    }
    case "case-approve":
      await postJson(`/api/cases/${id}/approve`, {});
      return "Quote approved.";
    case "case-reject":
      await postJson(`/api/cases/${id}/reject`, { reason: "Rejected in thread" });
      return "Quote rejected.";
    case "case-accept":
      await postJson(`/api/cases/${id}/accept`, {});
      return "Customer's yes recorded. Dispatch got the job.";
    case "askhire":
      return hireForBottleneck(decodeURIComponent(id));
    case "approve-plan":
      await postJson(`/api/approvals/${id}/approve`, {});
      return "Plan approved. No messages were sent.";
    case "ask": {
      // "ask:<employee>:<question>": an ask box on screen takes it; otherwise it goes to that employee's thread.
      const [who, ...words] = decodeURIComponent(id).split(":");
      const text = words.join(":");
      const ev = new CustomEvent("brevane-ask", { detail: { employee: who, text }, cancelable: true });
      if (typeof window !== "undefined" && !window.dispatchEvent(ev)) return "";
      const guide = GUIDE_THREAD[who as Employee];
      if (guide) {
        say(guide, "user", text);
        void answerIn(guide, who as Employee, text);
      } else {
        await startRouted(text, () => {});
      }
      return "";
    }
    case "hire":
      await postJson("/api/hire", { employee_id: decodeURIComponent(id) });
      return "Parts coordinator hired. The hire and its handoff are in the team activity.";
    default:
      throw new Error(`unknown action ${verb}`);
  }
}

export type { Args };
