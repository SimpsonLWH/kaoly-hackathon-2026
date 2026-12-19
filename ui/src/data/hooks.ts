import { usePaginatedQuery, useQuery } from "../backend/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { enabled } from "../features";
import type { ThreadHome } from "../threads-types";
import type { Attachment, Dashboard, Session } from "../types";
import {
  approvalWaiting,
  composerLocked,
  dashboardFor,
  runBusy,
  sessionFor,
  stoppableRunId,
  streamingReplyId,
  threadHome,
  toMessages,
} from "./adapt";
import { attachmentOf } from "./attachments";
import { api, pending } from "./backend";
import { usePendingMessages } from "./pending";
import { timingMark } from "./timing";

// What the screens read, live: each hook subscribes to Convex and hands back the old screens' shapes.

/** How many messages a thread loads at first, and how many more each time you scroll to the top. */
const FIRST_PAGE = 100;
// The sidebar reads threads in pages this big (the server never gives more than 100 at once).
const THREAD_PAGE = 100;
const OLDER_PAGE = 50;

/** You, as the screens' dashboard. Undefined until users.me arrives. */
export function useMe(): Dashboard | undefined {
  const user = useQuery(api.users.me, {});
  // What they asked to be called and the name of their AI employee: the greeting and the names on messages use them.
  const chosen = useQuery(api.assistantNames.get, {});
  return useMemo(
    () => (user === undefined || chosen === undefined ? undefined : dashboardFor(user, chosen)),
    [user, chosen],
  );
}

/** The sidebar's threads, narrowed by a title search. Null while loading. */
export function useThreadHome(query = ""): ThreadHome | null {
  const own = useQuery(api.threads.list, {});
  // The group chats you joined sit in the same list, by when they last moved.
  const joined = useQuery(api.threads.listJoined, {});
  const newest = useMemo(() => {
    if (!own || !joined || joined.length === 0) return own;
    return [...own, ...joined].sort((a, b) => b.updatedAt - a.updatedAt);
  }, [own, joined]);
  // Older threads: the list above holds the newest 100, so the rest wait behind a Show more row. The long list is
  // asked for only once Show more is pressed, one page at a time, and joins the newest by id.
  const [wantOlder, setWantOlder] = useState(false);
  const skipped = useRef(false);
  const older = usePaginatedQuery(api.threads.listPaginated, wantOlder ? {} : "skip", {
    initialNumItems: THREAD_PAGE,
  });
  const threads = useMemo(() => {
    if (!newest) return newest;
    if (!wantOlder) return newest;
    const seen = new Set(newest.map((t: any) => t._id));
    const rest = older.results.filter((t) => !seen.has(t._id));
    return rest.length === 0 ? newest : [...newest, ...rest].sort((a, b) => b.updatedAt - a.updatedAt);
  }, [newest, older.results, wantOlder]);
  // More may wait when the newest list is full, until the long list has been read to its end.
  const canMore =
    !!newest &&
    newest.length >= THREAD_PAGE &&
    (!wantOlder || older.status === "CanLoadMore" || (!skipped.current && older.status !== "Exhausted"));
  // The long list's first page is the same newest 100 shown already, so it is read through at once: the first press of Show more
  // lands on the next hundred, not on rows the person has.
  useEffect(() => {
    if (wantOlder && !skipped.current && older.status === "CanLoadMore") {
      skipped.current = true;
      older.loadMore(THREAD_PAGE);
    }
  }, [wantOlder, older.status, older.loadMore]);
  const loadMore = useCallback(() => {
    if (!wantOlder) setWantOlder(true);
    else older.loadMore(THREAD_PAGE);
  }, [wantOlder, older.loadMore]);
  // Which threads have a reply you haven't read: asked only while the unread marks are on.
  const unread = useQuery(api.threads.unread, enabled("unread") ? {} : "skip");
  // Where each thread's work stands: asked only while the In progress list is on.
  const states = useQuery(api.threads.states, enabled("tasks") ? {} : "skip");
  // The folders and what is in each: asked only while folders are on.
  const folders = useQuery(api.threadCollections.folders, enabled("collections") ? {} : "skip");
  return useMemo(() => {
    const busy = new Set<string>(
      (states ?? []).filter((s: any) => s.state === "working" || s.state === "waiting").map((s: any) => String(s.threadId)),
    );
    const found = threadHome(threads, query, new Set<string>(unread ?? []), busy);
    const home = found && canMore ? { ...found, more: loadMore } : found;
    if (!home || !folders) return home;
    return {
      ...home,
      collections: folders.collections.map((c: any) => ({
        id: String(c.id),
        name: c.name,
        threadIds: c.threadIds.map(String),
      })),
    };
  }, [threads, query, unread, states, folders, canMore, loadMore]);
}

/** Thrown while rendering a thread that can't be opened; ThreadBoundary shows the plain line for it. */
export class ThreadUnavailable extends Error {
  constructor() {
    super("thread unavailable");
  }
}

/** A thread with its messages, the reply streaming in, and its latest run (for Stop). The session is
 * undefined until its first page of messages arrives. `loadOlder` fetches the page before the oldest one
 * shown, and is null while one is loading or when there is nothing older.
 *
 * threads.get checks the id first. It answers null when the thread can't be opened (not an id, gone, or not
 * yours); this throws then, and ThreadBoundary catches that and shows one plain line. The messages and the run are asked for only once it has answered. */
export function useThreadSession(threadId: string): {
  session: Session | undefined;
  runId: string | null;
  /** The run the open browser belongs to: its pictures are the card's. */
  browserRunId?: string | null;
  locked: boolean;
  approvalWaiting?: boolean;
  /** A run of the thread is going: a message typed now waits in the queue and goes out when the run ends. */
  busy?: boolean;
  loadOlder: (() => void) | null;
} {
  const thread = useQuery(api.threads.get, { threadId });
  if (thread === null) throw new ThreadUnavailable();
  const id = thread?._id;
  const { results, status, loadMore } = usePaginatedQuery(api.messages.list, id ? { threadId: id } : "skip", {
    initialNumItems: FIRST_PAGE,
  });
  const streamingId = streamingReplyId(results);
  const streaming = useQuery(api.messages.streamingText, streamingId ? { messageId: streamingId } : "skip");
  const run = useQuery(api.runs.latest, id ? { threadId: id } : "skip");
  // The browser the agent works in, drawn as the picture card in this same thread.
  const browser = useQuery(api.browserThread.forThread, id ? { threadId: id } : "skip");
  // The files sent in this thread, shown as chips under the message that carries each.
  const sent = useQuery(api.attachments.forThread, id && enabled("attachments") ? { threadId: id } : "skip");
  const files = useMemo(() => {
    const byMessage = new Map<string, Attachment[]>();
    for (const f of sent ?? []) {
      if (!f.messageId) continue;
      byMessage.set(f.messageId, [...(byMessage.get(f.messageId) ?? []), attachmentOf(f)]);
    }
    return byMessage;
  }, [sent]);
  const waiting = usePendingMessages(pending, threadId);
  // Dev timing (timing.ts): the first text on screen, and the reply settled once it is saved and not streaming.
  const shownText = streaming?.text ?? "";
  useEffect(() => {
    if (shownText) timingMark("first-text");
  }, [shownText]);
  const settled = run?.replySavedAt !== undefined && !streamingId;
  useEffect(() => {
    if (settled) timingMark("settled");
  }, [settled]);

  const session = useMemo(() => {
    if (!thread || status === "LoadingFirstPage") return undefined;
    return sessionFor({
      id: threadId,
      title: thread.title,
      messages: toMessages(results, streaming, waiting, run, thread.queued?.messageId ?? null, files),
      run,
      approvalMode: thread.approvalMode,
      browser,
    });
  }, [thread, status, threadId, results, streaming, waiting, run, files, browser]);
  const loadOlder = useMemo(() => (status === "CanLoadMore" ? () => loadMore(OLDER_PAGE) : null), [status, loadMore]);
  return {
    session,
    runId: stoppableRunId(run),
    browserRunId: browser?.runId ?? null,
    locked: composerLocked(run),
    approvalWaiting: approvalWaiting(run),
    busy: runBusy(run),
    loadOlder,
  };
}
