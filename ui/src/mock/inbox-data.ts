// Ash's Inbox for the landing demo: her waiting cards (Dmitri's swap, Mrs Pathak's boiler, Hana's study group, with the
// clash flagged), and the notifications on the morning page. Nothing is sent: every action on the demo is a fixed state.
// Invented names throughout.

import { groupApprovals } from "../approvals-model";
import type { InboxDataSource } from "../data/inbox-source";
import { demoActions, useDemoState } from "./demo-thread";
import { CARDS, SAMPLE } from "./inbox";

// The demo sends nothing: each action resolves at once. Typed as never so it fits every action's result.
const nothing = async () => undefined as never;

/** Marks a demo card as approved: it is Sent in the thread and leaves the waiting list. */
export function approveMockCard(id: string): void {
  demoActions.approve(id);
}
/** Puts every demo card back to waiting, for the next run of the demo. */
export function resetMockCards(): void {
  demoActions.reset();
}

export const ASH_INBOX_DATA: InboxDataSource = {
  useInbox: () => ({ rows: SAMPLE, more: false, loadMore: () => undefined }),
  useInboxActions: () => ({
    read: nothing,
    readAll: nothing,
    dismiss: nothing,
    continueInChat: nothing,
    mailLink: nothing,
    snooze: nothing,
    lessLikeThis: nothing,
    setMuted: nothing,
  }),
  useMutedKinds: () => new Set<string>(),
  useApprovalGroups: () => {
    const demo = useDemoState();
    return groupApprovals(CARDS.filter((c) => !demo.approved.includes(c._id)));
  },
  useApprovalActions: () => ({
    problem: null,
    busy: {},
    decide: nothing,
    decideGroups: nothing,
    snooze: nothing,
    dismissGroup: nothing,
    decideAll: nothing,
    dismissAll: nothing,
    alwaysAllow: nothing,
  }),
  useApprovalHistory: () => ({ rows: null, more: false, loadMore: () => undefined }),
};
