import { createContext, type ReactNode, useContext } from "react";
import { useApprovalActions, useApprovalGroups } from "./approvals-actions";
import { bulkable } from "./approvals-model";
import { useUnreadInbox } from "./data/inbox";
import { askConfirm } from "./dialogs";

// What the bell and the Inbox sidebar row both show: what waits on you (approvals) and what you haven't read, and how to
// answer all the approvals. Live from the backend, unless a screen with no connection (the mock-ups) hands it in.

export type BellModel = {
  /** Approvals waiting on you, and how many of them Approve all would answer. */
  waiting: number;
  answerable: number;
  unread: number;
  onApproveAll: () => void;
};

export const InboxBellContext = createContext<BellModel | null>(null);

function Live({ children }: { children: (model: BellModel) => ReactNode }) {
  const groups = useApprovalGroups();
  const actions = useApprovalActions(groups);
  const unread = useUnreadInbox();
  return children({
    waiting: groups?.length ?? 0,
    answerable: bulkable(groups ?? []).length,
    unread,
    // The bell has no problem line of its own, so what could not be answered is said here.
    onApproveAll: () =>
      void actions.decideAll(true).then((problem) => {
        if (problem) void askConfirm({ title: "Some weren't answered", body: problem, confirmLabel: "OK" });
      }),
  });
}

/** Gives its children the counts: the handed-in ones if there are any, else live. */
export function BellSource({ children }: { children: (model: BellModel) => ReactNode }) {
  const forced = useContext(InboxBellContext);
  return forced ? children(forced) : <Live>{children}</Live>;
}

/** The count a badge shows: the number itself, 99+ past ninety-nine. */
export const badgeText = (count: number) => (count > 99 ? "99+" : String(count));
