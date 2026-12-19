// The landing's Drafts inbox: four waiting actions of three kinds (an email, a payment in the magic browser, a file from a
// friend's Mac), the notifications and the decided history. Approve and Reject change this store, so the real Inbox page
// updates as it would live. Nothing is sent or paid: each answer only moves a card from waiting to decided, and Undo puts it back.

import { useSyncExternalStore } from "react";
import { type ApprovalGroup, groupApprovals } from "../approvals-model";
import type { ApprovalCardData, DecidedApproval } from "../data/approvals";
import type { InboxDataSource } from "../data/inbox-source";
import type { InboxRow } from "../inbox-model";
import { card, field } from "./inbox";
import { ASH_INBOX_DATA } from "./inbox-data";

export type DraftKind = "email" | "pay" | "mac";

const NOW = Date.UTC(2026, 10, 2, 9, 30);
const HOUR = 3_600_000;

const WAITING: ApprovalCardData[] = [
  card(
    "dr-pathak",
    "Reply to Mrs Pathak about the boiler",
    "Your landlord wrote that the engineer is coming sometime Friday morning.",
    [
      field("to", "Mrs Pathak <gwen.pathak@cobblers-row.example>"),
      field("subject", "Boiler visit on Friday"),
      field("body", "Hi Mrs Pathak, could the engineer come between 8 and 12 on Friday? I'll be in."),
    ],
    { tool: "send" },
  ),
  card(
    "dr-aerolume",
    "Pay £138 to Aerolume",
    "London to Lisbon, 12 to 15 Nov. You asked Pemblo to book it and pay with the saved card.",
    [
      field("merchant", "Aerolume"),
      field("route", "London ⇄ Lisbon, 12–15 Nov"),
      field("amount", "£138.00"),
      field("card", "Visa •••• 4242 · Link"),
    ],
    { tool: "pay" },
  ),
  card(
    "dr-rubric",
    "Ask Hana's Mac for the genetics rubric",
    "The rubric is only on Hana's Mac. She is asked once, and nothing else is opened.",
    [field("file", "Genetics practical rubric.pdf"), field("from", "Hana's Mac"), field("allow", "Allow once")],
    { tool: "mac" },
  ),
  card(
    "dr-dmitri",
    "Reply to Dmitri about the shift swap",
    "Dmitri asked on Sunday night. He needs an answer by noon.",
    [
      field("to", "Dmitri <dmitri@spokeandsprocket.example>"),
      field("subject", "Thursday shift"),
      field("body", "Hi Dmitri, yes, I can take your Thursday 6 to 10pm shift."),
    ],
    { tool: "send" },
  ),
];

// Earlier decisions, so the history is never empty: one email that was sent.
const SEED_DECIDED: DecidedApproval[] = [
  {
    _id: "dec-joss",
    title: "Reply to Joss about the flat viewing",
    fields: [field("to", "Joss <joss@flatshare.example>")],
    outcome: "approved",
    decidedAt: NOW - 2 * HOUR,
    result: "Sent",
  },
];

// The notifications on the Inbox: what Pemblo did for you since you last looked.
const NOTICES: InboxRow[] = [
  {
    id: "notice-lisbon",
    kind: "brief",
    title: "Booked Lisbon flights",
    body: "London to Lisbon, 12 to 15 Nov. Waiting for your go on the payment.",
    trigger: "While you were out",
    status: "unread",
    at: NOW - 25 * 60_000,
  },
  {
    id: "notice-rubric",
    kind: "mail",
    title: "Hana sent the rubric",
    body: "It is on her Mac. Asking to share it once is waiting for your go.",
    trigger: "This morning",
    status: "unread",
    at: NOW - 80 * 60_000,
  },
];

/** The kind of a waiting action: the email, the payment or the friend's Mac. */
export function draftKind(c: ApprovalCardData): DraftKind {
  return c.tool === "pay" ? "pay" : c.tool === "mac" ? "mac" : "email";
}

// What an approval did, in its own words. A rejection says so.
const RESULT: Record<DraftKind, string> = {
  email: "Sent",
  pay: "Paid · ref AL7Q2K",
  mac: "Asked Hana",
};

export type Answered = { card: ApprovalCardData; index: number; approve: boolean };
type State = {
  waiting: ApprovalCardData[];
  decided: DecidedApproval[];
  /** The last answer, so the page can offer Undo until the next answer. */
  last: Answered | null;
};
const initial = (): State => ({ waiting: WAITING, decided: SEED_DECIDED, last: null });
let state: State = initial();
const listeners = new Set<() => void>();
const emit = (next: State) => {
  state = next;
  for (const l of listeners) l();
};
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
const snapshot = () => state;

/** Answers a waiting action. Approve and Reject both move it out of the waiting list into the decided history. */
export function answerDraft(id: string, approve: boolean): void {
  const index = state.waiting.findIndex((x) => x._id === id);
  const c = state.waiting[index];
  if (!c) return;
  emit({
    waiting: state.waiting.filter((x) => x._id !== id),
    decided: [
      {
        _id: c._id,
        title: c.title,
        fields: c.fields,
        outcome: approve ? "approved" : "rejected",
        decidedAt: Date.now(),
        result: approve ? RESULT[draftKind(c)] : "Rejected",
      },
      ...state.decided,
    ],
    last: { card: c, index, approve },
  });
}

/** Puts the last answered action back in the waiting list and takes its history line away. */
export function undoDraft(): void {
  const last = state.last;
  if (!last) return;
  const waiting = [...state.waiting];
  waiting.splice(Math.min(last.index, waiting.length), 0, last.card);
  emit({
    waiting,
    decided: state.decided.filter((d) => d._id !== last.card._id),
    last: null,
  });
}

/** Puts the whole demo back: every action waiting, the history as it began, the notifications unread. */
export function resetDrafts(): void {
  emit(initial());
}

/** The first waiting action, approved: what the landing's cursor presses on the Drafts section. */
export function approveFirstDraft(): void {
  const first = state.waiting[0];
  if (first) answerDraft(first._id, true);
}

/** The waiting actions, the history and the last answer, as the Inbox reads them. */
export function useDrafts(): State {
  return useSyncExternalStore(subscribe, snapshot, snapshot);
}

const noop = async () => undefined as never;

/** The Inbox data for the landing's Drafts section: the store's waiting list and history, with Approve and Reject wired to it. */
export const DRAFTS_INBOX_DATA: InboxDataSource = {
  ...ASH_INBOX_DATA,
  useInbox: () => ({ rows: NOTICES, more: false, loadMore: () => undefined }),
  useApprovalGroups: (): ApprovalGroup[] => groupApprovals(useDrafts().waiting),
  useApprovalActions: () => ({
    problem: null,
    busy: {},
    decide: async (group: ApprovalGroup, approve: boolean) => {
      for (const c of group.cards) answerDraft(c._id, approve);
    },
    decideGroups: async (ids: string[], approve: boolean) => {
      for (const id of ids) answerDraft(id, approve);
      return true;
    },
    snooze: noop,
    dismissGroup: noop,
    decideAll: async (approve: boolean) => {
      for (const c of [...state.waiting]) answerDraft(c._id, approve);
      return null;
    },
    dismissAll: noop,
    alwaysAllow: noop,
  }),
  useApprovalHistory: () => {
    const { decided } = useDrafts();
    return { rows: decided, more: false, loadMore: () => undefined };
  },
};
