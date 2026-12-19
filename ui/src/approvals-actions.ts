import { useMemo, useRef, useState } from "react";
import { type ApprovalGroup, BULK_LIMIT, bulkable, bulkProblem, groupApprovals } from "./approvals-model";
import type { BulkAnswer } from "./data/actions";
import { type ApprovalCardData, useAllApprovals, useApprovalInboxActions } from "./data/approvals";
import { actions } from "./data/backend";
import { askConfirm } from "./dialogs";
import { plainError } from "./request";

// Answering approvals, shared by the Inbox page and the rail bell: one at a time, several chosen, or all of them (with a
// confirm). Nothing here sends anything itself; every answer goes through approvals.decide / decideMany.

const SNOOZE_MS = 60 * 60 * 1000;

export type Busy = Record<string, "approve" | "reject">;

/** The approvals waiting on you, grouped as cards. Null while loading. */
export function useApprovalGroups(): ApprovalGroup[] | null {
  const cards = useAllApprovals();
  return useMemo(() => (cards ? groupApprovals(cards) : null), [cards]);
}

export function useApprovalActions(groups: ApprovalGroup[] | null) {
  const inbox = useApprovalInboxActions();
  const [busy, setBusy] = useState<Busy>({});
  const [problem, setProblemState] = useState<string | null>(null);
  // The last bulk answer's problem, for a caller (the bell) that has no problem line of its own to show.
  const lastProblem = useRef<string | null>(null);
  const setProblem = (p: string | null) => {
    lastProblem.current = p;
    setProblemState(p);
  };

  const mark = (ids: string[], how: "approve" | "reject" | null) =>
    setBusy((b) => {
      const next = { ...b };
      for (const id of ids) {
        if (how) next[id] = how;
        else delete next[id];
      }
      return next;
    });

  const decide = async (group: ApprovalGroup, approve: boolean, cost?: string) => {
    mark([group.id], approve ? "approve" : "reject");
    try {
      await (cost === undefined ? actions.decide(group.id, approve) : actions.decide(group.id, approve, cost));
    } finally {
      mark([group.id], null);
    }
  };

  // The setting first, then this card's approval: if saving the setting fails, nothing is approved.
  const alwaysAllow = async (card: ApprovalCardData) => {
    await actions.setAlwaysAllow(card.agentKey, card.tool);
    const group = groups?.find((g) => g.id === card._id);
    if (group) await decide(group, true);
  };

  /** Answers these groups together, in batches the backend accepts. Returns true when every call went through. */
  const decideGroups = async (ids: string[], approve: boolean): Promise<boolean> => {
    if (ids.length === 0) return true;
    setProblem(null);
    mark(ids, approve ? "approve" : "reject");
    const answers: BulkAnswer[] = [];
    try {
      for (let i = 0; i < ids.length; i += BULK_LIMIT) {
        const part = await actions.decideMany(ids.slice(i, i + BULK_LIMIT), approve);
        if (part === null) {
          setProblem(bulkProblem(answers));
          return false;
        }
        answers.push(...part);
      }
      setProblem(bulkProblem(answers));
      return true;
    } finally {
      mark(ids, null);
    }
  };

  /** Everything waiting that can be answered together, after a confirm. Profile suggestions and anything flagged are
   * left for you to answer one at a time. Returns the sentence for what could not be answered, or null. */
  const decideAll = async (approve: boolean): Promise<string | null> => {
    const ids = bulkable(groups ?? []).map((g) => g.id);
    if (ids.length === 0) return null;
    const held = (groups?.length ?? 0) - ids.length;
    const many = ids.length === 1 ? "the 1 waiting action" : `all ${ids.length} waiting actions`;
    const heldNote = held > 0 ? ` ${held === 1 ? "1 stays" : `${held} stay`} for you to answer one at a time.` : "";
    const ok = await askConfirm(
      approve
        ? {
            title: `Allow ${many}?`,
            body: `Each one runs once. Your settings stay as they are.${heldNote}`,
            confirmLabel: "Allow all",
          }
        : {
            title: `Reject ${many}?`,
            body: `None of them will run.${heldNote}`,
            confirmLabel: "Reject all",
            danger: true,
          },
    );
    if (!ok) return null;
    await decideGroups(ids, approve);
    return lastProblem.current;
  };

  const attempt = async (fn: () => Promise<unknown>) => {
    setProblem(null);
    try {
      await fn();
    } catch (err) {
      setProblem(plainError(err));
    }
  };

  /** Hides the card for an hour; it comes back after that. */
  const snooze = (group: ApprovalGroup) =>
    attempt(() =>
      inbox.snooze(
        group.cards.map((c) => c._id),
        Date.now() + SNOOZE_MS,
      ),
    );
  /** Takes the card off this list. Nothing is answered: the approval simply stops waiting here. */
  const dismissGroup = (group: ApprovalGroup) => attempt(() => inbox.dismiss(group.cards.map((c) => c._id)));
  /** Takes everything waiting off this list, after a confirm. Nothing is approved or rejected. */
  const dismissAll = async () => {
    if ((groups?.length ?? 0) === 0) return;
    const ok = await askConfirm({
      title: "Dismiss everything waiting?",
      body: "These leave this list. Nothing is approved or rejected: each one stays waiting in its chat until you answer it there or it runs out of time.",
      confirmLabel: "Dismiss all",
    });
    if (ok) await attempt(() => inbox.dismissAll());
  };

  return { busy, problem, decide, alwaysAllow, decideGroups, decideAll, snooze, dismissGroup, dismissAll };
}
