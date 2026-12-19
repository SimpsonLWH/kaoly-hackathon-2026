import { useMutation, usePaginatedQuery, useQuery } from "../backend/react";
import type { FunctionReturnType } from "../backend/server";
import { useMemo } from "react";
import { api } from "./backend";

// The approval cards a thread shows, live from approvals.pending (convex/approvals.ts).

export type ApprovalCardData = FunctionReturnType<typeof api.approvals.pending>[number];

/** Every approval waiting on you for the Inbox, oldest first: the ones you snoozed or dismissed are left out. Null while loading. */
export function useAllApprovals(): ApprovalCardData[] | null {
  const all = useQuery(api.approvals.pending, { inbox: true });
  return useMemo(() => (all === undefined ? null : [...all].sort((a, b) => a.expiresAt - b.expiresAt)), [all]);
}

/** This thread's waiting approvals, oldest first. Empty while loading. */
export function useThreadApprovals(threadId: string): ApprovalCardData[] {
  const all = useQuery(api.approvals.pending, {});
  return useMemo(
    () => (all ?? []).filter((card: any) => card.threadId === threadId || card.alsoThreadId === threadId),
    [all, threadId],
  );
}

/** How many real Go cards (a send, a payment, a post, a delete, a reminder, a browser release) wait on you in other threads than this one
 * (a reply may point at a card that is not in this thread). Cards that are not a Go, and cards past their time, are not counted. */
export function useWaitingElsewhere(threadId: string): number {
  const all = useQuery(api.approvals.pending, {});
  return useMemo(
    () =>
      (all ?? []).filter(
        (card: any) =>
          card.go && card.threadId !== threadId && card.alsoThreadId !== threadId && card.expiresAt > Date.now(),
      ).length,
    [all, threadId],
  );
}

/** A decided approval, as it is read from the backend's history. */
export type DecidedApproval = {
  _id: string;
  title: string;
  fields: ApprovalCardData["fields"];
  outcome: "approved" | "rejected" | "expired" | "cancelled";
  decidedAt: number;
  /** What the answer did, in its own words (the landing's demo says "Sent" or "Paid"). Shown instead of the outcome word. */
  result?: string;
};

/** Approvals you have decided, newest first, a page at a time. Null while the first page loads. */
export function useApprovalHistory(): { rows: DecidedApproval[] | null; more: boolean; loadMore: () => void } {
  const { results, status, loadMore } = usePaginatedQuery(api.approvals.history, {}, { initialNumItems: 25 });
  const rows = useMemo(
    () => (status === "LoadingFirstPage" ? null : (results as DecidedApproval[])),
    [results, status],
  );
  return { rows, more: status === "CanLoadMore", loadMore: () => loadMore(25) };
}

/** Waits for every call; fails only when none of them went through. */
async function all(calls: Promise<unknown>[]): Promise<void> {
  const done = await Promise.allSettled(calls);
  const failed = done.find((d): d is PromiseRejectedResult => d.status === "rejected");
  if (failed && done.every((d) => d.status === "rejected")) throw failed.reason;
}

/** Snoozing and dismissing approvals in the Inbox. Ids are the approvals' own. */
export function useApprovalInboxActions() {
  const snooze = useMutation(api.approvals.snooze);
  const dismiss = useMutation(api.approvals.dismiss);
  const dismissAll = useMutation(api.approvals.dismissAll);
  return {
    // A combined card is several approvals; if one of them is no longer waiting, the others are still done.
    snooze: (approvalIds: string[], until: number) =>
      all(approvalIds.map((id) => snooze({ approvalId: id as never, until }))),
    dismiss: (approvalIds: string[]) => all(approvalIds.map((id) => dismiss({ approvalId: id as never }))),
    dismissAll: () => dismissAll({}),
  };
}
