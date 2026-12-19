import { useConvex, useMutation, usePaginatedQuery, useQuery } from "../backend/react";
import { useMemo } from "react";
import type { InboxKind, InboxRow } from "../inbox-model";
import { api } from "./backend";

// The inbox's rows, live from the inbox functions (convex/inbox.ts, spec step-2p section 5.1). Dismissed and withdrawn items
// never come back from the list, so what is here is what you can see.

type Item = NonNullable<ReturnType<typeof usePaginatedQuery<typeof api.inbox.list>>["results"]>[number];

const KINDS: Record<string, InboxKind> = {
  calendar: "calendar",
  mail: "mail",
  brief: "brief",
  reminder: "reminder",
};

export function inboxRow(item: Item): InboxRow {
  return {
    id: item.id,
    kind: KINDS[item.family] ?? "other",
    title: item.title,
    body: item.body,
    trigger: item.trigger || null,
    status: item.status,
    // Mail-derived text is somebody else's words: the page shows it as quoted content.
    quoted: item.tainted,
    ...(item.mailId ? { mailId: item.mailId } : {}),
    ...("threadId" in item && item.threadId ? { threadId: String(item.threadId) } : {}),
    ...("page" in item && item.page === "contacts" ? { page: "contacts" as const } : {}),
    at: item.createdAt,
  };
}

const PAGE = 50;

/** Your items, newest first, a page at a time. `rows` is null while the first page loads. */
export function useInbox(): { rows: InboxRow[] | null; more: boolean; loadMore: () => void } {
  const { results, status, loadMore } = usePaginatedQuery(api.inbox.list, {}, { initialNumItems: PAGE });
  const rows = useMemo(() => (status === "LoadingFirstPage" ? null : results.map(inboxRow)), [results, status]);
  return { rows, more: status === "CanLoadMore", loadMore: () => loadMore(PAGE) };
}

/** How many you haven't read, up to 100 (past that the bell says 99+). Zero while loading. */
export function useUnreadInbox(): number {
  return useQuery(api.inbox.unreadCount, {})?.count ?? 0;
}

/** Which kinds of nudge you have muted (convex/nudgeControls.ts). Empty while loading. */
export function useMutedKinds(): ReadonlySet<string> {
  const state = useQuery(api.nudgeControls.state, {});
  return useMemo(() => new Set<string>(state?.mutedKinds ?? []), [state]);
}

export function useInboxActions() {
  const markRead = useMutation(api.inbox.markRead);
  const markAllRead = useMutation(api.inbox.markAllRead);
  const dismiss = useMutation(api.inbox.dismiss);
  const continueInChat = useMutation(api.inbox.continueInChat);
  const snooze = useMutation(api.nudgeControls.snooze);
  const lessLikeThis = useMutation(api.nudgeControls.lessLikeThis);
  const setMuted = useMutation(api.nudgeControls.setMuted);
  const client = useConvex();
  return {
    /** The link to the mail in the owner's mail app (their choice on the Email page), or null when there is none. */
    mailLink: (mailId: string): Promise<string | null> =>
      client.query(api.emailSettings.openInMail, { threadId: mailId }),
    read: (id: string) => markRead({ itemId: id }),
    /** Marks everything read, a batch at a time. */
    readAll: async () => {
      for (let more = true; more; ) more = (await markAllRead({})).more;
    },
    dismiss: (id: string) => dismiss({ itemId: id }),
    /** Takes the item out of the list for a day or a week; it comes back unread. */
    snooze: (id: string, days: 1 | 7) => snooze({ itemId: id, days }),
    /** Stops pushing this item's topic; the item stays in the list. */
    lessLikeThis: (id: string) => lessLikeThis({ itemId: id }),
    /** Stops (or starts again) pushing a kind of nudge. */
    setMuted: (kind: "mail" | "calendar", muted: boolean) => setMuted({ kind, muted }),
    /** Opens a thread for the item; resolves to its id. */
    continueInChat: (id: string) => continueInChat({ itemId: id }),
  };
}
