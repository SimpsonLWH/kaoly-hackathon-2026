import type { ActivityView, ThreadFilter } from "./threads-types";

// Plain words for the threads screens. Pure, so the wording is tested.

const FILTER: Record<ThreadFilter, string> = {
  all: "All",
  tasks: "Tasks",
  recents: "Recents",
  unread: "Unread",
  archived: "Archived",
};
export const filterLabel = (f: ThreadFilter) => FILTER[f];

/** The local calendar day a time falls on, as a key: messages on the same day share it. */
export function dayKey(at: number | undefined): string {
  return at === undefined ? "" : new Date(at).toDateString();
}

/** A day separator's label: Today, Yesterday, then the date. */
export function dayLabel(at: number, now: number = Date.now()): string {
  const day = new Date(at);
  const today = new Date(now);
  const yesterday = new Date(now);
  yesterday.setDate(today.getDate() - 1);
  if (day.toDateString() === today.toDateString()) return "Today";
  if (day.toDateString() === yesterday.toDateString()) return "Yesterday";
  return day.toLocaleDateString([], { weekday: "long", month: "long", day: "numeric" });
}

/** Messages in runs of one calendar day, in order: each run is one sticky day header and its messages. A message with no time
 *  stays in the run before it (the first ones, with none, make a run with no label). */
export function groupDays<T extends { at?: number }>(
  items: T[],
): { key: string; at: number | undefined; items: T[] }[] {
  const days: { key: string; at: number | undefined; items: T[] }[] = [];
  for (const item of items) {
    const last = days[days.length - 1];
    const key = dayKey(item.at);
    if (last && (item.at === undefined || key === last.key)) last.items.push(item);
    else if (last && last.at === undefined) {
      last.key = key;
      last.at = item.at;
      last.items.push(item);
    } else days.push({ key, at: item.at, items: [item] });
  }
  return days;
}

export const unreadLabel = (n: number) => (n > 0 ? `${n} unread` : "");

export const needLabel = (n: number) => (n === 0 ? "Nothing needs you" : n === 1 ? "1 needs you" : `${n} need you`);

const ACTIVITY: Record<ActivityView, string> = { inline: "Steps shown", collapsed: "Steps folded" };
export const activityLabel = (v: ActivityView) => ACTIVITY[v];

export function collectionNameProblem(name: string): string | null {
  const t = name.trim();
  if (!t) return "Give the collection a name.";
  if (t.length > 60) return "Keep the name under 60 characters.";
  return null;
}

const clock = (ms: number) =>
  new Date(ms).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false });

// A slot on the schedule widget: "09:00 to 09:30 · Standup".
export const scheduleLine = (item: { title: string; start: number; end: number }) =>
  `${clock(item.start)} to ${clock(item.end)} · ${item.title}`;
