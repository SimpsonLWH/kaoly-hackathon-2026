import type { Doc } from "../backend/data-model";
import { withoutBidi } from "../shared/bidiText";
import { maskedTitle } from "../shared/titleMask";
import { AGENT_NAME } from "../thread-panel-model";
import type { ThreadHome, ThreadRow } from "../threads-types";
import type { Attachment, Dashboard, Message, Part, Session, SessionStatus } from "../types";

// The one place where Convex's records become the shapes the screens were written for (types.ts,
// threads-types.ts). Screens keep reading Session, Message and ThreadRow; only this file knows the
// backend. Everything here is pure, so it is tested without a backend (adapt.test.ts).

/** Handles for the two authors in a solo thread: you, and your agent. */
export const ME = "me";
export const AGENT = "split";

/** The line under a reply that stopped or failed before it finished. */
export const FAILED_REPLY = "This reply stopped before it finished. Send it again if you still need it.";
/** The same line when the owner pressed Stop. */
export const STOPPED_REPLY = "You stopped this reply.";
/** Under a message sent while the last reply was being saved: it starts once that run ends. */
export const STEER_NOTE = "Kaoly will see this on its next step";
export const QUEUED_NOTE = "I'll get to this next.";

const TITLE_MAX = 60;
/** The words the server gives a message of files alone: their quoted names. The chips say it already. */
const FILES_ONLY_TEXT = /^\(attached: ("[^"]*"(, )?)+\)$/;

/** A message you sent that the server hasn't listed yet, keyed by the id the app gave it. */
export interface PendingMessage {
  clientMessageId: string;
  text: string;
  at: number;
}

/** The streaming text query's answer: the text so far, null once the reply stopped streaming, or
 * undefined while it loads. */
export type StreamingText = { status: string; text: string } | null | undefined;

/** The latest run's state: null when the thread has none yet, undefined while it loads. */
export type RunState =
  | {
      status: Doc<"runs">["status"];
      replySavedAt?: number /** What the run is on now, in plain words (convex/lib/stepWords.ts). */;
      step?: string;
      /** What a stop left, from the run's own records (convex/lib/stopOutcome.ts). */
      stopOutcome?: string;
    }
  | null
  | undefined;

export function threadRow(t: Doc<"threads">): ThreadRow {
  return {
    id: t._id,
    title: maskedTitle(t.title),
    status: "done",
    task: false,
    startedBy: ME,
    members: [ME],
    updatedAt: t.updatedAt,
    unread: 0,
    collections: [],
    pinned: t.pinned,
    // A routine's results thread is marked (channel null) so Recents can tell it from the chat the routine was made from.
    ...(t.routineId ? { channel: null } : {}),
    ...(t.archived ? { archived: true } : {}),
  };
}

/** The sidebar's lists: your threads, most recent first, narrowed by a title search. Null while loading. */
export function threadHome(
  threads: Doc<"threads">[] | undefined,
  query: string,
  /** The ids of threads holding a reply you haven't read (threads.unread). */
  unread: ReadonlySet<string> = new Set(),
  /** The ids of threads with work running or waiting on you (threads.states). */
  busy: ReadonlySet<string> = new Set(),
): ThreadHome | null {
  if (!threads) return null;
  const q = query.trim().toLowerCase();
  const rows = threads
    .filter((t) => !q || t.title.toLowerCase().includes(q))
    .map((t) => ({ ...threadRow(t), unread: unread.has(t._id) ? 1 : 0, task: busy.has(t._id) }));
  // Pinned threads first; each group keeps its order (the list arrives most recent first, and pinning doesn't change it).
  rows.sort((a, b) => Number(b.pinned === true) - Number(a.pinned === true));
  return {
    main: null,
    filter: "all",
    threads: rows,
    collections: [],
    counts: {
      all: rows.length,
      tasks: rows.filter((r) => r.task).length,
      unread: rows.filter((r) => r.unread > 0).length,
      unreadMessages: rows.filter((r) => r.unread > 0).length,
      needYou: 0,
    },
  };
}

/** The signed-in person (users.me), as the dashboard the screens read: the greeting and the account
 * menu use the full name and email; messages show your first name. Null while loading. */
export function dashboardFor(
  user: { name: string | null; email: string | null } | null | undefined,
  /** What the owner asked to be called, and the name they gave their AI employee (assistantNames.get). */
  chosen: { agentName?: string | null; callName?: string | null } = {},
): Dashboard {
  const name = user?.name?.trim() || null;
  const first = name?.split(/\s+/)[0] ?? null;
  const call = chosen.callName?.trim() || null;
  return {
    me: ME,
    myName: name ?? undefined,
    ...(call && { callName: call }),
    myEmail: user?.email ?? null,
    names: { [ME]: call ?? first ?? "You", [AGENT]: chosen.agentName?.trim() || AGENT_NAME },
    needsYou: [],
  };
}

/** A new thread is named after its first message: one line, cut at a word. */
export function titleFrom(text: string): string {
  const line = maskedTitle(text.replace(/\s+/g, " ").trim());
  if (!line) return "New thread";
  if (line.length <= TITLE_MAX) return line;
  const cut = line.slice(0, TITLE_MAX);
  const space = cut.lastIndexOf(" ");
  return `${(space > 20 ? cut.slice(0, space) : cut).trimEnd()}…`;
}

/** The reply being written right now, if any. `page` is newest first, as messages.list returns it. */
export function streamingReplyId(page: Doc<"messages">[]): Doc<"messages">["_id"] | null {
  return page.find((m) => m.role === "assistant" && m.status === "streaming")?._id ?? null;
}

type Listed = Doc<"messages"> & { authorName?: string; authorIsYou?: boolean; agentLabel?: string };

function toMessage(
  m: Listed,
  streamingId: string | null,
  streaming: StreamingText,
  queuedId: string | null,
  files: readonly Attachment[] = [],
): Message {
  if (m.role === "user")
    return {
      id: m._id,
      // Your own words are yours; another person's carry their name (convex/messages.ts list), never the viewer's.
      author: m.authorIsYou === false && m.authorUserId ? `user:${m.authorUserId}` : ME,
      ...(m.authorIsYou === false && m.authorName && { authorName: m.authorName }),
      kind: "said",
      text: FILES_ONLY_TEXT.test(m.text) ? "" : withoutBidi(m.text),
      at: m.createdAt,
      ...(files.length > 0 && { attachments: [...files] }),
      ...(m._id === queuedId && { queued: true }),
    };
  const agentLabel = m.agentLabel ? { agentLabel: m.agentLabel } : {};
  if (m.status === "streaming") {
    // Only the reply the streaming query was asked about gets its text; any other is still empty.
    const text = m._id === streamingId && streaming ? streaming.text : m.text;
    return { id: m._id, author: AGENT, kind: "note", text, at: m.createdAt, draft: true, ...agentLabel };
  }
  if (m.status === "failed")
    return { id: m._id, author: AGENT, kind: "note", text: m.text, at: m.createdAt, unfinished: true, ...agentLabel };
  return { id: m._id, author: AGENT, kind: "note", text: m.text, at: m.createdAt, ...agentLabel };
}

/** The thread's messages in reading order: the stored ones, the streaming reply's text so far, then
 * what you just sent that the server hasn't listed yet. When the latest run stopped or failed before
 * any reply, an empty unfinished reply stands in for it. */
export function toMessages(
  page: Listed[],
  streaming: StreamingText,
  pending: PendingMessage[],
  run: RunState = null,
  queuedId: string | null = null,
  /** The thread's sent files, by the message that carries them (attachments.forThread). */
  files: ReadonlyMap<string, Attachment[]> = new Map(),
): Message[] {
  const streamingId = streamingReplyId(page);
  const stored = [...page].reverse().map((m) => toMessage(m, streamingId, streaming, queuedId, files.get(m._id)));
  const newest = page[0];
  if (newest?.role === "user" && (run?.status === "failed" || run?.status === "canceled")) {
    stored.push({ id: `unfinished-${newest._id}`, author: AGENT, kind: "note", text: "", unfinished: true });
  }
  // Stop leaves the run canceled: the newest reply it left behind says the owner stopped it, not that it broke.
  if (run?.status === "canceled") {
    const last = stored.at(-1);
    if (last?.unfinished && last.author === AGENT) {
      last.stopped = true;
      if (run.stopOutcome) last.stopOutcome = run.stopOutcome;
    }
  }
  const listed = new Set(page.map((m) => m.clientMessageId).filter(Boolean));
  const waiting = pending
    .filter((p) => !listed.has(p.clientMessageId))
    .map<Message>((p) => ({
      id: `pending-${p.clientMessageId}`,
      author: ME,
      kind: "said",
      text: withoutBidi(p.text),
      at: p.at,
      pending: true,
    }));
  return [...stored, ...waiting];
}

/** A thread is working while its latest run runs; that is what shows the status strip and Stop. */
export function sessionStatus(run: RunState): SessionStatus | undefined {
  if (run === undefined) return undefined;
  // Once the final reply is saved, the reply is done; the run's last steps are not shown as work.
  if (run?.status === "running") return run.replySavedAt === undefined ? "working" : "done";
  // Waiting on your Go: not working, so no "working on it" line.
  if (run?.status === "waiting_approval") return "waiting";
  return run?.status === "failed" ? "failed" : "done";
}

/** The run Stop would cancel: one still running or waiting for your approval (runs.cancel takes both). */
export function stoppableRunId(run: { _id: string; status: Doc<"runs">["status"] } | null | undefined): string | null {
  return run && (run.status === "running" || run.status === "waiting_approval") ? run._id : null;
}

/** A card is waiting for your Go: a plain yes or no typed in the box answers it (run-engine spec R7.1). */
export function approvalWaiting(run: RunState): boolean {
  return run?.status === "waiting_approval";
}

/** A run of the thread is going (writing, waiting for your Go, a question, or something to fix): a message typed now is kept in the queue
 * (run-engine spec R9) and goes out when the run ends. */
export function runBusy(run: RunState): boolean {
  return (
    run?.status === "running" ||
    run?.status === "waiting_approval" ||
    run?.status === "waiting_user_input" ||
    run?.status === "needs_attention"
  );
}

/** The composer is locked while the run is waiting for your Go or still writing its reply. Once the reply is saved, a
 * send is accepted and waits for the run to end (run-engine spec, section 7). */
export function composerLocked(run: RunState): boolean {
  return run?.status === "waiting_approval" || (run?.status === "running" && run.replySavedAt === undefined);
}

/** The browser of a thread (convex/browserThread.ts forThread), as the part the chat's picture card draws. Only while the
 * browser is starting or open: a closed one leaves no card. The id is the session's, so the card is the same one for the whole run. */
export interface ThreadBrowser {
  runId: string;
  sessionId: string;
  status: string;
  startedAt: number;
  host: string;
}

export function browserPartFor(browser: ThreadBrowser | null | undefined): Part | undefined {
  if (!browser || (browser.status !== "starting" && browser.status !== "active")) return undefined;
  return {
    id: browser.sessionId,
    person: ME,
    status: "working",
    viewOnly: true,
    createdAt: browser.startedAt,
    browser: {
      url: browser.host ? `https://${browser.host}` : "",
      title: browser.host,
      // The picture comes from the stored frames by the run id, not from this stamp.
      shotAt: browser.startedAt,
      control: "agent",
      activity: browser.host ? `Looking at ${browser.host}` : "Opening the browser",
    },
  };
}

export function sessionFor(input: {
  id: string;
  title: string;
  messages: Message[];
  run: RunState;
  /** The thread's approval level (threads.setApprovalMode); a thread with none set is Auto. */
  approvalMode?: "auto" | "balanced" | "strict";
  /** The thread's open browser, if any: shown as the picture card in this same thread. */
  browser?: ThreadBrowser | null;
}): Session {
  const status = sessionStatus(input.run);
  const ended = input.run?.status === "succeeded" || input.run?.status === "failed" || input.run?.status === "canceled";
  const saved = input.run?.status === "running" && input.run.replySavedAt !== undefined;
  // An ended run has no page the agent is still on, whatever the browser row last said. A saved
  // reply with the page still open keeps the card (Take control) but not the "working" line.
  const open = browserPartFor(input.browser);
  // A run that finished well leaves its browser open while the owner is in the thread (owner, 5 Nov 2026; convex/browserHold.ts): the
  // picture stays, with no "working" line, until the browser really stops, and then nothing is shown (owner, 5 Nov 2026). A failed or cancelled
  // run stops its browser at once, so it leaves no card.
  const held = input.run?.status === "succeeded";
  const quiet = open?.browser ? { ...open, browser: { ...open.browser, activity: undefined } } : open;
  const part = ended ? (held ? quiet : undefined) : open && saved ? quiet : open;
  return {
    id: input.id,
    text: input.title,
    startedBy: ME,
    members: [ME],
    me: ME,
    status,
    ...(input.run?.step ? { step: input.run.step } : {}),
    messages: input.messages,
    ...(part ? { parts: [part] } : {}),
    settings: { mode: input.approvalMode ?? "auto", instructions: "" },
  };
}
