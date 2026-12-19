import { ApiError } from "./request";
import type { Route } from "./router";

// An item opened here was deleted (in another tab, or by someone else): one plain line, then back
// to its list, instead of a broken page or a not-found line again on every load.

export type ItemKind =
  | "thread"
  | "doc"
  | "deck"
  | "recording"
  | "person"
  | "collection"
  | "routine"
  | "briefing"
  | "page"
  | "skill"
  | "note";

const LINE: Record<ItemKind, string> = {
  thread: "This thread was deleted.",
  doc: "This doc was deleted.",
  deck: "This deck was deleted.",
  recording: "This recording was deleted.",
  person: "This person isn't here any more.",
  collection: "This collection was deleted.",
  routine: "This routine was deleted.",
  briefing: "This briefing isn't here any more.",
  page: "This page was deleted.",
  skill: "This skill was deleted.",
  note: "This note was deleted.",
};

const BACK: Record<ItemKind, Route> = {
  thread: { name: "home" },
  doc: { name: "content", section: "docs" },
  deck: { name: "content", section: "decks" },
  recording: { name: "content", section: "recordings" },
  person: { name: "content", section: "people" },
  collection: { name: "content", section: "library" },
  routine: { name: "powers", tab: "routines" },
  briefing: { name: "foryou" },
  page: { name: "wiki" },
  skill: { name: "powers", tab: "skills" },
  note: { name: "wiki" },
};

export function goneLine(kind: ItemKind): string {
  return LINE[kind];
}

export function listOf(kind: ItemKind): Route {
  return BACK[kind];
}

/** Whether a failure means the item isn't there any more. */
export function isGone(err: unknown): boolean {
  return err instanceof ApiError && (err.status === 404 || err.status === 410);
}

/** An item page's load: when the item was deleted, its line shows, the page goes back to the list,
 * and the load never settles (the page is leaving, so it never shows a problem too). Other failures
 * pass through to the page as before. */
export function orLeave<T>(load: Promise<T>, kind: ItemKind): Promise<T> {
  return load.catch(async (err: unknown) => {
    if (await leaveIfGone(err, kind)) return new Promise<T>(() => undefined);
    throw err;
  });
}

/** On a deleted item: shows its one line, goes back to its list and returns true. Otherwise false. */
export async function leaveIfGone(err: unknown, kind: ItemKind): Promise<boolean> {
  if (!isGone(err)) return false;
  const [{ showProblem }, { go }] = await Promise.all([import("./store"), import("./router")]);
  showProblem(goneLine(kind));
  go(listOf(kind));
  return true;
}
