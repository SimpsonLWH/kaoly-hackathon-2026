import { useMemo, useState } from "react";
import { bulkable, decidedRow } from "./approvals-model";
import { useInboxData } from "./data/inbox-source";
import { askConfirm } from "./dialogs";
import { enabled, extrasHidden } from "./features";
import { firstTab, type InboxTab, visibleRows } from "./inbox-model";
import { InboxView } from "./inbox-view";
import { errorText } from "./library";
import { go } from "./router";
import { AGENT_NAME } from "./thread-panel-model";

/** The Inbox page: approvals waiting on you, notifications, and history, live. The demo passes `navigate` so nothing leaves the page. */
export function InboxPage({ navigate = go }: { navigate?: typeof go } = {}) {
  const { useInbox, useInboxActions, useMutedKinds, useApprovalGroups, useApprovalActions, useApprovalHistory } =
    useInboxData();
  const { rows, more, loadMore } = useInbox();
  const groups = useApprovalGroups();
  const approvals = useApprovalActions(groups);
  const act = useInboxActions();
  const muted = useMutedKinds();
  const history = useApprovalHistory();
  const contactsWaiting = (useInboxData().useContactsWaiting ?? (() => 0))();
  const decided = useMemo(() => history.rows?.map(decidedRow) ?? null, [history.rows]);
  const [chosen, setChosen] = useState<InboxTab | null>(null);
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const [problem, setProblem] = useState<string | null>(null);
  // Until you pick a tab, the page opens on Needs action.
  const tab = chosen ?? firstTab();

  // A card answered elsewhere drops out of the list; it must drop out of the selection too.
  const live = useMemo(() => new Set(groups?.map((g) => g.id)), [groups]);
  const picked = useMemo(() => new Set([...selected].filter((id) => live.has(id))), [selected, live]);

  const [busy, setBusy] = useState<ReadonlySet<string>>(new Set());
  const run = (fn: () => Promise<unknown>) => {
    setProblem(null);
    fn().catch((err: unknown) => setProblem(errorText(err)));
  };
  // A nudge control call for one row: its controls stay disabled until the call settles, so a double tap never schedules two wakes.
  const runRow = (id: string, fn: () => Promise<unknown>) => {
    if (busy.has(id)) return;
    setBusy((b) => new Set(b).add(id));
    setProblem(null);
    fn()
      .catch((err: unknown) => setProblem(errorText(err)))
      .finally(() =>
        setBusy((b) => {
          const next = new Set(b);
          next.delete(id);
          return next;
        }),
      );
  };

  const dismissAll = async () => {
    const ids = visibleRows(rows ?? [])
      .filter((r) => r.status === "unread")
      .map((r) => r.id);
    if (ids.length === 0) return;
    const ok = await askConfirm({
      title: ids.length === 1 ? "Dismiss the 1 notification?" : `Dismiss all ${ids.length} notifications?`,
      body: "They leave this list. Nothing else changes.",
      confirmLabel: "Dismiss all",
    });
    if (ok) run(() => Promise.all(ids.map((id) => act.dismiss(id))));
  };

  return (
    <InboxView
      tab={tab}
      onTab={setChosen}
      rows={rows}
      more={more}
      onMore={loadMore}
      problem={problem ?? approvals.problem}
      now={Date.now()}
      onRead={(id) => run(() => act.read(id))}
      onReadAll={() => run(() => act.readAll())}
      onDismiss={(id) => run(() => act.dismiss(id))}
      muted={muted}
      busy={busy}
      onSnooze={(id, days) => runRow(id, () => act.snooze(id, days))}
      onLessLikeThis={(id) => runRow(id, () => act.lessLikeThis(id))}
      onMute={(kind, on, id) => runRow(id, () => act.setMuted(kind, on))}
      onChange={() => navigate({ name: "settings", section: "notifications" })}
      onDismissAll={() => void dismissAll()}
      onContinue={(id) =>
        run(async () => {
          const res = await act.continueInChat(id);
          navigate({ name: "job", id: String(res) });
        })
      }
      contactsWaiting={contactsWaiting}
      onOpenContacts={extrasHidden() ? undefined : () => navigate({ name: "settings", section: "contacts" })}
      onOpenThread={(id) =>
        id.startsWith("emp:") ? navigate({ name: "team-employee", id: id.slice(4) }) : navigate({ name: "job", id })
      }
      onOpenMail={(mailId) =>
        run(async () => {
          const link = await act.mailLink(mailId);
          if (!link) throw new Error("There's no link to that email.");
          window.open(link, "_blank", "noopener");
        })
      }
      decided={decided}
      decidedMore={history.more}
      onDecidedMore={history.loadMore}
      onDismissAllCards={() => void approvals.dismissAll()}
      onBack={() => navigate({ name: "home" })}
      onAllowAll={() => void approvals.decideAll(true)}
      onRejectAll={() => void approvals.decideAll(false)}
      onSettings={
        enabled("notification-settings") ? () => navigate({ name: "settings", section: "notifications" }) : undefined
      }
      onExit={() => navigate({ name: "home" })}
      needs={{
        agent: AGENT_NAME,
        groups,
        busy: approvals.busy,
        selected: picked,
        onSelect: (id, on) =>
          setSelected((cur) => {
            const next = new Set(cur);
            if (on) next.add(id);
            else next.delete(id);
            return next;
          }),
        onSelectAll: (on) => setSelected(on ? new Set(bulkable(groups ?? []).map((g) => g.id)) : new Set()),
        onDecide: (group, approve, cost) => void approvals.decide(group, approve, cost),
        onAlwaysAllow: (card) => void approvals.alwaysAllow(card),
        onDecideSelected: (approve) =>
          void approvals
            .decideGroups(
              bulkable(groups ?? [])
                .filter((g) => picked.has(g.id))
                .map((g) => g.id),
              approve,
            )
            .then((ok) => ok && setSelected(new Set())),
        onSnooze: (group) => void approvals.snooze(group),
        onDismissCard: (group) => void approvals.dismissGroup(group),
        onOpenThread: (id) => go({ name: "job", id }),
      }}
    />
  );
}
