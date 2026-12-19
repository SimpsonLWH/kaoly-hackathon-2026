import { useSyncExternalStore } from "react";
import { ApiError, api } from "./api";
import { actions } from "./data/backend";
import { onProblem } from "./problem-line";
import { plainError } from "./request";
import type { AgentSettings, Attachment, Dashboard, Decision, Message, Session } from "./types";

// The page's live state: the dashboard and every job looked at so far, polled while the tab is
// visible. A poll that changes nothing doesn't re-render (the apps do the same). Opening a job
// shows what's cached at once and refreshes underneath; sending shows the message at once.

interface State {
  dashboard: Dashboard | null;
  sessions: Record<string, Session>;
  pending: Record<string, Message[]>;
  problem: string | null;
  signedOut: boolean;
  /** The last poll couldn't get through; what's on screen is the last good state and polling goes on. */
  reconnecting: boolean;
  /** Actions on their way, so a second press does nothing. */
  busy: Record<string, true>;
}

// The old app kept a copy of the page in this browser; Convex now keeps everything live, so nothing
// is cached. The old copy is removed on sign-out. Unsent drafts stay through a session that ran out (drafts.ts claimDrafts) and go on an explicit sign-out.
const CACHE = "split-cache-v1";

export function forgetCache() {
  try {
    localStorage.removeItem(CACHE);
  } catch {
    /* nothing to forget */
  }
}

/** Signed in (again): an earlier ran-out sign-in no longer counts. */
/** Signed in: who you are (users.me, through data/adapt.ts), for the screens that read the dashboard. */
export function markSignedIn(dashboard: Dashboard) {
  if (state.signedOut || !same(state.dashboard, dashboard)) set({ signedOut: false, dashboard });
}

/** Signed out: nothing from this account stays on screen or in the browser. */
export function forgetAll() {
  forgetCache();
  actions.forget();
  state = { ...state, dashboard: null, sessions: {}, pending: {} };
  for (const l of listeners) l();
}

let state: State = {
  dashboard: null,
  sessions: {},
  pending: {},
  problem: null,
  signedOut: false,
  reconnecting: false,
  busy: {},
};
const listeners = new Set<() => void>();
let open: string | null = null;
let timer: number | undefined;

let clearing: number | undefined;
function set(next: Partial<State>) {
  state = { ...state, ...next };
  // A problem line leaves on its own after a few seconds, so lines never pile up.
  if (next.problem) {
    window.clearTimeout(clearing);
    const shown = next.problem;
    clearing = window.setTimeout(() => {
      if (state.problem === shown) set({ problem: null });
    }, 6_000);
  }
  if (next.signedOut) forgetCache();
  for (const l of listeners) l();
}

/** Keeps the old object when the new one says the same thing, so nothing re-renders. */
function same<T>(a: T | null | undefined, b: T): boolean {
  return a != null && JSON.stringify(a) === JSON.stringify(b);
}

function failed(e: unknown) {
  if (e instanceof ApiError && e.status === 401) set({ signedOut: true });
  else set({ problem: plainError(e, "Can't reach Pemblo right now.") });
}

// Every request that may write into the state gets a number; a response older than the newest one
// already applied is dropped, so a slow poll can't put back what a send or a newer poll replaced.
let requests = 0;
let applied = 0;

function land(n: number, next: Partial<State>) {
  if (n < applied) return;
  applied = n;
  if (Object.keys(next).length) set(next);
}

export async function refresh() {
  const n = ++requests;
  try {
    const board = await api.dashboard();
    const next: Partial<State> = {};
    if (!same(state.dashboard, board)) next.dashboard = board;
    if (state.reconnecting) next.reconnecting = false;
    if (open) {
      const id = open;
      const s = await api.session(id).catch((e: unknown) => {
        if (e instanceof ApiError && e.status === 404) {
          land(n, next);
          threadGone(id);
          return null;
        }
        throw e;
      });
      if (!s || open !== id) return;
      if (!same(state.sessions[open], s)) next.sessions = { ...state.sessions, [open]: s };
      next.pending = settle(open, s);
    }
    land(n, next);
  } catch (e) {
    if (n < applied) return;
    // A poll that can't get through keeps the last state on screen with a small Reconnecting hint and
    // tries again on its own; it never raises a toast. Only an ended sign-in changes the page.
    if (e instanceof ApiError && e.status === 401) failed(e);
    else if (!state.reconnecting) set({ reconnecting: true });
  }
}

/** The open thread was deleted (here or in another tab): one plain line, then back to the list. */
function threadGone(id: string) {
  if (open === id) open = null;
  const rest = { ...state.sessions };
  delete rest[id];
  set({ sessions: rest, problem: "This thread was deleted." });
  if (typeof location !== "undefined" && location.pathname.includes(encodeURIComponent(id)))
    void import("./router").then((r) => r.go({ name: "home" }));
}

/** What makes a sent message the same one as the server's: its text and its files. */
function signature(m: Message): string {
  return `${m.text}\n${(m.attachments ?? []).map((a) => a.id).join(",")}`;
}

/** Drops the sent messages the server now has. */
function settle(id: string, s: Session): Record<string, Message[]> {
  const waiting = state.pending[id] ?? [];
  if (!waiting.length) return state.pending;
  const sent = new Set((s.messages ?? []).map(signature));
  return { ...state.pending, [id]: waiting.filter((m) => !sent.has(signature(m))) };
}

let polling = false;

/** Polls every 2 s with a job open (1 s while Split is planning its answer), 5 s otherwise; stops
 * while the tab is hidden. Starts once. */
export function startPolling() {
  if (polling) return;
  polling = true;
  const tick = () => {
    window.clearTimeout(timer);
    if (document.visibilityState === "visible") void refresh();
    timer = window.setTimeout(tick, !open ? 5_000 : state.sessions[open]?.status === "planning" ? 1_000 : 2_000);
  };
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") tick();
  });
  tick();
}

export function openSession(id: string | null) {
  open = id;
  if (id) void refresh();
}

/** Starts a thread with its first message (Convex, data/actions.ts). Null when it didn't start. */
export function startJob(text: string, attachments: Attachment[] = []): Promise<string | null> {
  return actions.startThread(
    text,
    attachments.map((a) => a.id),
  );
}

/** Sends a message (Convex, data/actions.ts); false when it didn't go, so the composer gives the words back.
 * Private messages and files have no backend yet and are hidden (features.ts). */
export function say(
  id: string,
  text: string,
  _privately = false,
  attachments: Attachment[] = [],
  mentions: { kind: "thread"; threadId: string }[] = [],
): Promise<boolean> {
  return actions.send(
    id,
    text,
    attachments.map((a) => a.id),
    mentions,
  );
}

// One click is one action: a button pressed again while its first press is still on its way does
// nothing (and shows as busy). A press the job no longer wants (it's finished) refreshes the thread
// so the button goes away, instead of letting it be pressed again and again.
function busyKey(kind: string, id: string) {
  return `${kind}:${id}`;
}

async function once<T>(key: string, run: () => Promise<T>, fallback: T): Promise<T> {
  if (state.busy[key]) return fallback;
  set({ busy: { ...state.busy, [key]: true } });
  try {
    return await run();
  } catch (e) {
    failed(e);
    // Whatever the server said, show what's true now (a finished job loses its buttons).
    if (!(e instanceof ApiError && e.status === 401)) void refresh();
    return fallback;
  } finally {
    const rest = { ...state.busy };
    delete rest[key];
    set({ busy: rest });
  }
}

/** Whether an action is on its way (its button shows busy and can't be pressed again). */
export function useBusy(kind: string, id: string): boolean {
  return useStore((s) => Boolean(s.busy[busyKey(kind, id)]));
}

export function answer(id: string, text: string) {
  return once(
    busyKey("answer", id),
    async () => {
      const s = await api.answer(id, text);
      set({ sessions: { ...state.sessions, [id]: s } });
    },
    undefined,
  );
}

/** Renames a thread (Convex, data/actions.ts); the list picks the name up live. */
export async function rename(id: string, title: string) {
  await actions.rename(id, title);
}

export function decide(jobId: string, decision: Decision) {
  return once(
    busyKey("decide", jobId),
    async () => {
      await api.decide(jobId, decision);
      await refresh();
    },
    undefined,
  );
}

/** Gives the page back to the agent (the take-control window closed). The agent reads it again. */
export function handBack(id: string, partId: string) {
  return once(
    busyKey("hand-back", partId),
    async () => {
      await api.handBack(id, partId);
      await refresh();
    },
    undefined,
  );
}

export function cancelSignIn(id: string, partId: string) {
  return once(
    busyKey("sign-in", partId),
    async () => {
      await api.cancelSignIn(id, partId);
      await refresh();
    },
    undefined,
  );
}

/** Your agent's Auto, Balanced or Strict and extra instructions for this job; the job shows them at once. */
export async function saveSettings(id: string, patch: Partial<AgentSettings>) {
  try {
    const settings = await api.saveJobSettings(id, patch);
    const s = state.sessions[id];
    if (s) set({ sessions: { ...state.sessions, [id]: { ...s, settings } } });
    await refresh();
  } catch (e) {
    failed(e);
  }
}

/** Opens the take-control window: the agent pauses and the live view's address comes back. Null when it fails. */
export function takeControl(id: string, partId: string): Promise<string | null> {
  return once(
    busyKey("sign-in", partId),
    async () => {
      const { liveUrl } = await api.takeControl(id, partId);
      await refresh();
      return liveUrl;
    },
    null,
  );
}

/** Archives a thread or brings it back (Convex, data/actions.ts). False when it didn't go; the problem
 * line says why. */
export function archive(id: string, archived: boolean): Promise<boolean> {
  return actions.archive(id, archived);
}

/** Deletes a thread for good (Convex, data/actions.ts). True when it's gone, false when it failed; the problem line says why. */
export async function deleteJob(id: string): Promise<boolean> {
  const gone = await actions.remove(id);
  if (gone) {
    // Close the thread before anything asks for it again (deleting another one from the list leaves the open one alone).
    if (open === id) openSession(null);
    const rest = { ...state.sessions };
    delete rest[id];
    set({ sessions: rest });
  }
  return gone;
}

export function askToSend(id: string) {
  return once(
    busyKey("send", id),
    async () => {
      await api.askToSend(id);
      await refresh();
    },
    undefined,
  );
}

/** The state as it is now, for tests and for code that reads it outside a hook. */
export function snapshot(): Readonly<State> {
  return state;
}

// A short message in the app's toast (it clears on the next good refresh or a click).
export function showProblem(message: string | null) {
  set({ problem: message });
}

export function clearProblem() {
  set({ problem: null });
}

// A failed action in the data layer shows here (problem-line.ts).
onProblem(showProblem);

export function useStore<T>(pick: (s: State) => T): T {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => pick(state),
  );
}
