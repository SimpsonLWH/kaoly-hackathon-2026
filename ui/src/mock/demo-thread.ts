// The landing demo's thread, "t-demo": the request Ash sent, Pip's reply streaming in, its helper reading the bills sheet, and
// the three drafts waiting for her go. The landing's DemoThreads drives this store on a timeline; the real thread view and its
// approval cards read it. Approving a card marks it Sent in the thread and takes it off the waiting list. Mock data only.
import { useSyncExternalStore } from "react";
import type { ApprovalCardData } from "../data/approvals";
import type { HelperRow } from "../helpers-model";
import type { Session } from "../types";
import { CARDS } from "./inbox";

export const DEMO_THREAD_ID = "t-demo";
const START = Date.UTC(2026, 10, 2, 9, 30);

export type HelperStep = "none" | "gmail" | "calendar" | "drafting" | "done";

export type DemoState = {
  /** Ash's request has been sent. */
  requested: boolean;
  /** Characters of Pip's reply showing. */
  replyChars: number;
  /** The helper's step: not started, reading Gmail, reading Calendar, drafting, or done. */
  helper: HelperStep;
  /** How many of the drafts have appeared. */
  cardsShown: number;
  /** Ids of the cards approved so far. */
  approved: readonly string[];
  /** When the helper started and finished, in ms, so its row counts the real seconds. */
  helperAt: number;
  helperEnd: number | null;
};

const EMPTY: DemoState = {
  requested: false,
  replyChars: 0,
  helper: "none",
  cardsShown: 0,
  approved: [],
  helperAt: 0,
  helperEnd: null,
};
let state: DemoState = EMPTY;
const listeners = new Set<() => void>();

function set(patch: Partial<DemoState>): void {
  state = { ...state, ...patch };
  for (const fn of listeners) fn();
}

/** The demo's state, read as it changes. */
export function useDemoState(): DemoState {
  return useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    () => state,
  );
}

export const demoActions = {
  request: () => set({ requested: true }),
  reply: (chars: number) => set({ replyChars: chars }),
  helper: (helper: HelperStep) =>
    set(
      helper === "gmail"
        ? { helper, helperAt: Date.now(), helperEnd: null }
        : helper === "done"
          ? { helper, helperEnd: Date.now() }
          : { helper },
    ),
  cards: (shown: number) => set({ cardsShown: shown }),
  approve: (id: string) => {
    if (state.approved.includes(id)) return;
    set({ approved: [...state.approved, id] });
  },
  reset: () => {
    state = EMPTY;
    for (const fn of listeners) fn();
  },
};

/** The reply Pip writes to the request. */
export const DEMO_REPLY = "On it. Three drafts for Dmitri, Mrs Pathak and Hana, nothing sent yet.";

/** The drafts the thread asks Ash to approve, in the order they appear. */
export const DEMO_CARDS: ApprovalCardData[] = CARDS.slice(0, 3) as ApprovalCardData[];

/** The thread as it stands: the request, Pip's reply so far, and a line for each approved draft. */
export function demoSession(s: DemoState): Session {
  const messages: Array<Record<string, unknown>> = [];
  if (s.requested) {
    messages.push({
      id: "d-req",
      author: "ash",
      kind: "said",
      text: "Sort out Dmitri's shift swap and the boiler visit on Friday.",
      at: START,
    });
  }
  if (s.replyChars > 0) {
    messages.push({ id: "d-reply", author: "pip", kind: "said", text: DEMO_REPLY.slice(0, s.replyChars), at: START });
  }
  for (const id of s.approved) {
    const card = DEMO_CARDS.find((c) => c._id === id);
    if (card) {
      messages.push({ id: `d-sent-${id}`, author: "pip", kind: "said", text: `Sent: ${card.title}.`, at: START });
    }
  }
  return {
    id: DEMO_THREAD_ID,
    startedBy: "ash",
    text: "Shift swap and the boiler",
    names: { ash: "Ash", pip: "Pip" },
    members: ["ash", "pip"],
    status: "done",
    messages,
  } as unknown as Session;
}

/** The drafts still waiting: the ones shown and not yet approved. */
export function demoCards(s: DemoState): ApprovalCardData[] {
  return DEMO_CARDS.slice(0, s.cardsShown).filter((c) => !s.approved.includes(c._id));
}

/** The helper row for the thread: reading the bills sheet, then done. */
export function demoHelpers(s: DemoState): HelperRow[] | null {
  if (s.helper === "none") return null;
  const line: Record<Exclude<HelperStep, "none">, string> = {
    gmail: "Reading Gmail",
    calendar: "Reading Calendar",
    drafting: "Drafting replies",
    done: "Done",
  };
  return [
    {
      runId: "run-drafts",
      parentRunId: null,
      status: s.helper === "done" ? "done" : "running",
      statusLine: line[s.helper],
      topic: "The shift swap, the boiler visit and Hana's reply",
      helperThreadId: null,
      startedAt: s.helperAt,
      endedAt: s.helper === "done" ? s.helperEnd : null,
    } as HelperRow,
  ];
}
