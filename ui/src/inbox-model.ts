// The inbox's rows in the page's own shape, and how they are grouped. Pure, so it can be tested.

export type InboxKind = "calendar" | "mail" | "brief" | "reminder" | "routine" | "other";
export type InboxStatus = "unread" | "read" | "acted" | "dismissed" | "withdrawn";

export type InboxRow = {
  id: string;
  kind: InboxKind;
  title: string;
  body: string;
  /** The one-line reason the message came now. */
  trigger: string | null;
  /** The mail this came from, when it came from one: "Open in mail" follows it. */
  mailId?: string;
  /** The thread this notice belongs to ("Open thread" follows it). */
  threadId?: string;
  /** A question for you: a chat glyph stands where the date is, and "Answer question" continues it in chat. */
  question?: boolean;
  /** The page where the notice is acted on ("Open Contacts" follows it). */
  page?: "contacts";
  /** Show the body under the title while the row is closed (History: which draft, to whom). */
  preview?: boolean;
  /** Words taken from somebody else (mail): shown as quoted content. */
  quoted?: boolean;
  status: InboxStatus;
  at: number;
  /** Replaces the kind's word at the right of a line (a decided approval says what you decided). */
  label?: string;
};

export const KIND_LABEL: Record<InboxKind, string> = {
  calendar: "Calendar",
  mail: "Mail",
  brief: "Brief",
  reminder: "Reminder",
  routine: "Routine",
  other: "Update",
};

export type InboxTab = "needs" | "notifications" | "history";

/** Notifications: what you haven't read, plus whatever you opened during this visit (so a row doesn't vanish under your
 * finger the moment you open it). */
export function notificationRows(rows: InboxRow[], stay: ReadonlySet<string> = new Set()): InboxRow[] {
  return visibleRows(rows).filter((r) => r.status === "unread" || stay.has(r.id));
}

/** History: what you have read, acted on or dismissed, newest first. */
export function historyRows(rows: InboxRow[], stay: ReadonlySet<string> = new Set()): InboxRow[] {
  return rows
    .filter((r) => (r.status === "read" || r.status === "acted" || r.status === "dismissed") && !stay.has(r.id))
    .sort((a, b) => b.at - a.at);
}

/** The bell's count: approvals waiting on you plus notifications you haven't read. */
export function waitingTotal(approvals: number, unread: number): number {
  return approvals + unread;
}

/** The Inbox button's spoken name: what waits for your Go and what is unread, said apart, never one mixed number. */
export function inboxLabel(approvals: number, unread: number): string {
  const parts = [approvals > 0 && `${approvals} waiting for your Go`, unread > 0 && `${unread} unread`].filter(Boolean);
  return parts.length ? `Inbox, ${parts.join(", ")}` : "Inbox";
}

/** The tab to open on: always Needs action, so the Inbox opens the same way every time (it says so when nothing waits). */
export function firstTab(): InboxTab {
  return "needs";
}

/** Rows you can still see: dismissed and withdrawn ones are gone from the list. */
export function visibleRows(rows: InboxRow[]): InboxRow[] {
  return rows.filter((r) => r.status !== "dismissed" && r.status !== "withdrawn").sort((a, b) => b.at - a.at);
}

export function unreadCount(rows: InboxRow[]): number {
  return visibleRows(rows).filter((r) => r.status === "unread").length;
}

/** A tab's count as its label shows it: "50+" when more pages exist than are loaded, so the number is never a false total. */
export function tabCountLabel(loaded: number, more: boolean): string {
  return more ? `${loaded}+` : String(loaded);
}

/** "Today", "Yesterday", or the date, by the viewer's own calendar day. */
export function dayLabel(at: number, now: number): string {
  const day = (t: number) => {
    const d = new Date(t);
    return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  };
  const diff = Math.round((day(now) - day(at)) / 86_400_000);
  if (diff <= 0) return "Today";
  if (diff === 1) return "Yesterday";
  return new Date(at).toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" });
}

export function groupByDay(rows: InboxRow[], now: number): { label: string; rows: InboxRow[] }[] {
  const groups: { label: string; rows: InboxRow[] }[] = [];
  for (const row of visibleRows(rows)) {
    const label = dayLabel(row.at, now);
    const last = groups[groups.length - 1];
    if (last && last.label === label) last.rows.push(row);
    else groups.push({ label, rows: [row] });
  }
  return groups;
}
