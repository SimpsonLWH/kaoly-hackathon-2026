// The thread menu's choices for this visitor (rename, pin, archive, read/unread, delete), kept in this browser only.
// Server data never changes: Delete only takes the thread out of this visitor's Recents.

type Prefs = {
  titles: Record<string, string>;
  pinned: string[];
  archived: string[];
  removed: string[];
  unread: string[];
  read: string[];
};

const KEY = "kaoly-thread-prefs";
const EMPTY: Prefs = { titles: {}, pinned: [], archived: [], removed: [], unread: [], read: [] };

export function prefs(): Prefs {
  try {
    return { ...EMPTY, ...(JSON.parse(localStorage.getItem(KEY) ?? "{}") as Partial<Prefs>) };
  } catch {
    return { ...EMPTY };
  }
}

function save(change: (p: Prefs) => void): { ok: true } {
  const p = prefs();
  change(p);
  try {
    localStorage.setItem(KEY, JSON.stringify(p));
  } catch {
    // Storage refused (private window): the choice lasts until the next refresh of the list.
  }
  return { ok: true };
}

const toggle = (list: string[], id: string, on: boolean) => [...list.filter((x) => x !== id), ...(on ? [id] : [])];

type Thread = { _id: string; title: string; pinned?: boolean; archived?: boolean };

/** One thread with this visitor's title, pin and archive applied. */
export function withPrefs<T extends Thread>(t: T, p: Prefs = prefs()): T {
  const id = String(t._id);
  return { ...t, title: p.titles[id] ?? t.title, pinned: p.pinned.includes(id), archived: p.archived.includes(id) };
}

/** Recents: deleted and archived threads out, the rest with this visitor's choices. */
export function shownInRecents<T extends Thread>(list: T[]): T[] {
  const p = prefs();
  return list.filter((t) => !p.removed.includes(String(t._id)) && !p.archived.includes(String(t._id))).map((t) => withPrefs(t, p));
}

/** The Archived filter: this visitor's archived threads, not deleted. */
export function archivedOnly<T extends Thread>(list: T[]): T[] {
  const p = prefs();
  return list.filter((t) => p.archived.includes(String(t._id)) && !p.removed.includes(String(t._id))).map((t) => withPrefs(t, p));
}

/** The unread dots: the given ids, minus the ones marked Done, plus the ones marked unread. */
export function unreadIds(given: string[]): string[] {
  const p = prefs();
  return [...new Set([...given.filter((id) => !p.read.includes(id)), ...p.unread])];
}

type Args = Record<string, unknown>;
const id = (args: Args) => String(args.threadId ?? "");

/** The thread menu's writes, answered from this browser. */
export const PREF_WRITES: Record<string, (args: Args) => Promise<unknown>> = {
  "threads:rename": async (args) =>
    save((p) => {
      p.titles = { ...p.titles, [id(args)]: String(args.title ?? "").slice(0, 200) };
    }),
  "threads:setPinned": async (args) =>
    save((p) => {
      p.pinned = toggle(p.pinned, id(args), args.pinned === true);
    }),
  "threads:setArchived": async (args) =>
    save((p) => {
      p.archived = toggle(p.archived, id(args), args.archived === true);
    }),
  "threads:markUnread": async (args) =>
    save((p) => {
      p.unread = toggle(p.unread, id(args), true);
      p.read = toggle(p.read, id(args), false);
    }),
  "threads:markRead": async (args) =>
    save((p) => {
      p.unread = toggle(p.unread, id(args), false);
      p.read = toggle(p.read, id(args), true);
    }),
  "threads:remove": async (args) =>
    save((p) => {
      p.removed = toggle(p.removed, id(args), true);
      p.pinned = toggle(p.pinned, id(args), false);
      p.archived = toggle(p.archived, id(args), false);
    }),
};
