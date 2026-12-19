import { plainError } from "../request";
import { titleFrom } from "./adapt";
import type { Pending } from "./pending";
import { timingMark, timingNewThread, timingStart } from "./timing";

// Everything the screens change, as plain functions over one `mutate`. The app binds `mutate` to the
// Convex client (backend.ts); tests bind it to a fake. Failures always reach the person as one plain line.

/** The backend calls the screens make, by name, with their arguments. */
/** One answer from approvals.decideMany. */
export type BulkAnswer =
  | { approvalId: string; outcome: "approved" | "rejected" }
  | {
      approvalId: string;
      outcome: "refused";
      reason: "not_allowed" | "already_decided" | "expired" | "one_at_a_time" | "fill_in_first";
    };

export interface Calls {
  "threads.create": { title: string; platform?: "web" };
  "threads.rename": { threadId: string; title: string };
  "threads.setArchived": { threadId: string; archived: boolean };
  "threads.setPinned": { threadId: string; pinned: boolean };
  "threads.remove": { threadId: string };
  "threads.markRead": { threadId: string };
  "threads.markUnread": { threadId: string };
  "threads.setApprovalMode": { threadId: string; mode: "auto" | "balanced" | "strict" };
  "messages.startThread": {
    title: string;
    platform?: "web";
    clientMessageId: string;
    text: string;
    attachmentIds?: string[];
  };
  "messages.send": {
    threadId: string;
    clientMessageId: string;
    text: string;
    attachmentIds?: string[];
    mentions?: { kind: "thread"; threadId: string }[];
  };
  "followUps.add": {
    threadId: string;
    clientMessageId: string;
    text: string;
    mentions?: { kind: "thread"; threadId: string }[];
  };
  "followUps.remove": { id: string };
  "followUps.sendNow": { id: string };
  "runs.cancel": { runId: string };
  "approvals.decide": { approvalId: string; approve: boolean; cost?: string };
  "approvals.decideMany": { approvalIds: string[]; approve: boolean };
  "toolModes.setToolMode": { agentKey: string; tool: string; mode: "auto" | "ask" | "always_allow" };
  "userInputs.answer": { userInputId: string; picks: ({ choice: number } | { other: string })[] };
  "browserPrompts.answerSignIn": { promptId: string; username: string; secret: string; save: boolean };
  "browserPrompts.answerCode": { promptId: string; code: string };
  "browserPrompts.answerUseSaved": { promptId: string; approve: boolean };
  "browserPrompts.cancel": { promptId: string };
}

// The server's refusal of a message while a reply is on its way (convex/lib/runStart.ts).
const SERVER_BUSY = "Wait for the reply to finish, or stop it first.";

/** What the owner typed on a card. Never stored, logged or kept in state after it is sent. */
export type CardDetails = { number: string; expiry: string; cvc: string; name: string };

export type Mutate = <K extends keyof Calls>(name: K, args: Calls[K]) => Promise<unknown>;

/** Shown when a first message fails as the session ends. Says nothing about what was typed. */
export const DROPPED_BY_SIGN_OUT = "That didn't send because you were signed out. Sign in again and send it once more.";

export function createActions(deps: {
  mutate: Mutate;
  pending: Pending;
  onProblem: (message: string) => void;
  /** Sends the card details the owner typed (convex/browserCard.ts). They are passed through and held nowhere. */
  enterCard?: (promptId: string, details: CardDetails) => Promise<unknown>;
  newId?: () => string;
  now?: () => number;
}) {
  const { mutate, pending, onProblem } = deps;
  const newId = deps.newId ?? (() => crypto.randomUUID());
  const now = deps.now ?? Date.now;
  // Presses still on their way, so pressing again does nothing.
  const inFlight = new Set<string>();
  // Which signed-in session this is. Signing out moves it on, so anything still on its way from the last
  // person (a thread being made, a failure to report) is dropped when it lands instead of acting for them.
  let session = 0;

  /** Shows a problem, unless it belongs to a session that has since signed out. */
  function report(from: number, err: unknown) {
    if (from === session) onProblem(plainError(err));
  }

  async function attempt(run: () => Promise<unknown>): Promise<boolean> {
    const from = session;
    try {
      await run();
      return true;
    } catch (err) {
      report(from, err);
      return false;
    }
  }

  async function once(key: string, run: () => Promise<unknown>): Promise<boolean> {
    if (inFlight.has(key)) return false;
    inFlight.add(key);
    try {
      return await attempt(run);
    } finally {
      inFlight.delete(key);
    }
  }

  /** Sends a message with its own client id, so a resend is stored once. False when it didn't go. */
  async function send(
    threadId: string,
    raw: string,
    attachmentIds: string[] = [],
    mentions: { kind: "thread"; threadId: string }[] = [],
  ): Promise<boolean> {
    const text = raw.trim();
    // Files alone are a message too (the server words it as the names of the files).
    if (!text && attachmentIds.length === 0) return false;
    timingStart();
    const clientMessageId = newId();
    pending.add(threadId, { clientMessageId, text, at: now() });
    try {
      const went = await attempt(async () => {
        try {
          await mutate("messages.send", {
            threadId,
            clientMessageId,
            text,
            ...(attachmentIds.length > 0 && { attachmentIds }),
            ...(mentions.length > 0 && { mentions }),
          });
        } catch (err) {
          // Another tab started a reply a moment before this send arrived: the words wait in the queue (same id, so a resend adds
          // them once) instead of being refused. Files can't wait, so that send still shows the refusal.
          if (attachmentIds.length > 0 || plainError(err) !== SERVER_BUSY) throw err;
          await mutate("followUps.add", { threadId, clientMessageId, text, ...(mentions.length > 0 && { mentions }) });
        }
      });
      timingMark("send-done");
      return went;
    } finally {
      // Convex settles a mutation only once the queries on screen include it, so the real message
      // is listed by now and the pending copy can go.
      pending.remove(threadId, clientMessageId);
    }
  }

  return {
    send,

    /** A new thread named after its first message, made and sent in one backend call: it either exists with its message or does not
     * exist at all. Its id, or null when it didn't start (the problem line says why, and the composer keeps the words). */
    async startThread(raw: string, attachmentIds: string[] = []): Promise<string | null> {
      const text = raw.trim();
      if (!text && attachmentIds.length === 0) return null;
      const from = session;
      timingNewThread();
      timingStart();
      try {
        const started = (await mutate("messages.startThread", {
          title: titleFrom(text) || "Files",
          platform: "web",
          clientMessageId: newId(),
          text,
          ...(attachmentIds.length > 0 && { attachmentIds }),
        })) as { threadId: string };
        timingMark("send-done");
        // Signed out while it was being made: the last person's words aren't shown for anyone.
        return from === session ? String(started.threadId) : null;
      } catch (err) {
        // A failure that lands after a sign-out would show the last person's problem to the next: it gets a fixed line with no words of theirs.
        if (from === session) onProblem(plainError(err));
        else onProblem(DROPPED_BY_SIGN_OUT);
        return null;
      }
    },

    rename: (threadId: string, title: string) =>
      attempt(() => mutate("threads.rename", { threadId, title: title.trim() })),

    archive: (threadId: string, archived: boolean) =>
      attempt(() => mutate("threads.setArchived", { threadId, archived })),

    /** Deletes a thread for good. One press at a time. False when it did not go; the problem line says why. */
    remove: (threadId: string) => once(`remove:${threadId}`, () => mutate("threads.remove", { threadId })),

    /** Pins a thread to the top of your list, or lets it go. */
    pin: (threadId: string, pinned: boolean) => attempt(() => mutate("threads.setPinned", { threadId, pinned })),

    /** Marks a thread read, or unread again. */
    markRead: (threadId: string) => attempt(() => mutate("threads.markRead", { threadId })),
    markUnread: (threadId: string) => attempt(() => mutate("threads.markUnread", { threadId })),
    /** Sets a thread's approval level: Auto, or Strict (which checks with you before anything changes or sends). */
    setApprovalMode: (threadId: string, mode: "auto" | "balanced" | "strict") =>
      attempt(() => mutate("threads.setApprovalMode", { threadId, mode })),

    /** On sign-out: forgets the messages on their way and drops whatever lands later from this session. */
    forget() {
      session += 1;
      pending.clear();
    },

    /** Keeps a message typed while a reply is being made; it goes out when the reply ends (run-engine spec R9). Its own client id, so a
     * resend adds it once. False when it didn't go. */
    queue: (threadId: string, raw: string, mentions: { kind: "thread"; threadId: string }[] = []): Promise<boolean> => {
      const text = raw.trim();
      if (!text) return Promise.resolve(false);
      const clientMessageId = newId();
      return attempt(() =>
        mutate("followUps.add", { threadId, clientMessageId, text, ...(mentions.length > 0 && { mentions }) }),
      );
    },
    /** A message sent while a reply is being made: it steers the work. The words are kept and put first at once, so the reply stops at a safe
     * point (never in the middle of a send, or while a card waits) and Pemblo answers this message next, with the thread so far as context. */
    interrupt: (
      threadId: string,
      raw: string,
      mentions: { kind: "thread"; threadId: string }[] = [],
    ): Promise<boolean> => {
      const text = raw.trim();
      if (!text) return Promise.resolve(false);
      const clientMessageId = newId();
      return attempt(async () => {
        const id = await mutate("followUps.add", {
          threadId,
          clientMessageId,
          text,
          ...(mentions.length > 0 && { mentions }),
        });
        // add returns the waiting row, or the message itself when nothing was running (sendNow then does nothing). Once the words are
        // kept, a failed "put first" must not report failure: the box would refill and a resend would add the message twice. It stays
        // in the queue with its Send now button.
        try {
          await mutate("followUps.sendNow", { id: String(id) });
        } catch {
          /* kept in the queue */
        }
      });
    },
    /** A waiting message goes next ("Send now"): at a safe point the reply stops, never in the middle of a send or while a card waits. */
    sendQueuedNow: (id: string) => once(`sendNow:${id}`, () => mutate("followUps.sendNow", { id })),
    /** Takes a waiting message back. */
    removeQueued: (id: string) => once(`removeQueued:${id}`, () => mutate("followUps.remove", { id })),

    /** Stops the reply being written. One press at a time. */
    stop: (runId: string) => once(`stop:${runId}`, () => mutate("runs.cancel", { runId })),

    /** Approves or rejects one approval. One press at a time per approval, whichever button. */
    decide: (approvalId: string, approve: boolean, cost?: string) =>
      once(`decide:${approvalId}`, () =>
        mutate("approvals.decide", cost === undefined ? { approvalId, approve } : { approvalId, approve, cost }),
      ),

    /** Sets how an action is handled for an agent version: always allowed, or back to waiting for your Go ("auto"). One press at a
     * time per tool. */
    setToolMode: (agentKey: string, tool: string, mode: "auto" | "always_allow") =>
      once(`toolMode:${agentKey}:${tool}`, () => mutate("toolModes.setToolMode", { agentKey, tool, mode })),
    /** Answers several approvals at once. The answers by approval (what was refused and why), or null when the call
     * itself failed (the problem line says so). A combined card is answered through its first approval. */
    async decideMany(approvalIds: string[], approve: boolean): Promise<BulkAnswer[] | null> {
      const from = session;
      try {
        return (await mutate("approvals.decideMany", { approvalIds, approve })) as BulkAnswer[];
      } catch (err) {
        report(from, err);
        return null;
      }
    },

    /** Answers a question Split asked: one pick per question, a numbered choice or your own words. One press at a time. */
    answerQuestion: (userInputId: string, picks: ({ choice: number } | { other: string })[]) =>
      once(`answer:${userInputId}`, () => mutate("userInputs.answer", { userInputId, picks })),

    /** The browser's cards (convex/browserPrompts.ts): a login typed in, a code read out, a saved login used, or the card closed. One press at a time. */
    answerSignIn: (promptId: string, username: string, secret: string, save: boolean) =>
      once(`prompt:${promptId}`, () => mutate("browserPrompts.answerSignIn", { promptId, username, secret, save })),
    answerCode: (promptId: string, code: string) =>
      once(`prompt:${promptId}`, () => mutate("browserPrompts.answerCode", { promptId, code })),
    answerUseSaved: (promptId: string, approve: boolean) =>
      once(`prompt:${promptId}`, () => mutate("browserPrompts.answerUseSaved", { promptId, approve })),
    enterCard: (promptId: string, details: CardDetails) =>
      once(`prompt:${promptId}`, () =>
        deps.enterCard ? deps.enterCard(promptId, details) : Promise.reject(new Error("no card")),
      ),
    cancelPrompt: (promptId: string) => once(`prompt:${promptId}`, () => mutate("browserPrompts.cancel", { promptId })),

    /** Sets a tool to always allow for one agent version (E5). One press at a time per tool. */
    setAlwaysAllow: (agentKey: string, tool: string) =>
      once(`alwaysAllow:${agentKey}:${tool}`, () =>
        mutate("toolModes.setToolMode", { agentKey, tool, mode: "always_allow" }),
      ),
  };
}

export type Actions = ReturnType<typeof createActions>;
