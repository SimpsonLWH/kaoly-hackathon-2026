// What a thread row offers, worked out from who is looking. Only the person who started a chat can
// delete it (for everyone); anyone in it can archive it, which hides it from their own lists.

export type RowAction = "done" | "archive" | "delete";

/** The … menu's items: Archive for everyone in the thread, Delete (red, after a confirm) for its starter. */
export function rowMenu(startedBy: string, me: string | undefined): RowAction[] {
  return me !== undefined && startedBy === me ? ["archive", "delete"] : ["archive"];
}

/** The confirm line before a delete: once, and it says it's for everyone. */
export const DELETE_CONFIRM = "Delete this thread for everyone? This can't be undone.";

/** How long the pointer rests on a row before its preview card opens (ms). */
export const PREVIEW_DELAY_MS = 510;

/** The preview card's body: the first few lines of the latest message. */
export function previewLines(text: string, max = 3): string[] {
  return text
    .replace(/\*\*/g, "")
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(0, max);
}
