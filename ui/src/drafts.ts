// An unsent message is kept per thread, so it is still there after a reload or a trip to another thread, and gone once it is
// sent. It lives in this browser only. Storage can be missing or refuse (a private window, blocked site data), so every read and
// write is guarded: without it the box simply starts empty, as before.

const PREFIX = "split:draft:";
/** The draft for the "What needs doing?" box on the home page, where there is no thread yet. */
export const NEW_THREAD_DRAFT = "new";

export function loadDraft(key: string): string {
  try {
    return window.localStorage.getItem(PREFIX + key) ?? "";
  } catch {
    return "";
  }
}

/** Keeps the text, or forgets the draft when there is none. */
export function saveDraft(key: string, text: string): void {
  try {
    if (text.trim() === "") window.localStorage.removeItem(PREFIX + key);
    else window.localStorage.setItem(PREFIX + key, text);
  } catch {
    // No storage: nothing is kept, and nothing breaks.
  }
}

const OWNER = "split:draft-owner";

/** Says whose drafts these are. A session that ran out keeps them for the same person to come back to; a different person
 * signing in on this browser starts with none, and so does anyone when the drafts have no owner on record. Run once the signed-in person is known, before any box reads its draft. */
export function claimDrafts(owner: string): void {
  try {
    const held = window.localStorage.getItem(OWNER);
    // Drafts with no owner on record (left by an older build) cannot be told apart from another person's, so they go too.
    if (held !== owner) clearDrafts();
    window.localStorage.setItem(OWNER, owner);
  } catch {
    // No storage: nothing is kept.
  }
}

/** Forgets every draft and whose they were: when the person signs out on purpose, so the next person on this browser never sees the last person's unsent words. */
export function clearDrafts(): void {
  try {
    const keys: string[] = [];
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const key = window.localStorage.key(i);
      if (key?.startsWith(PREFIX)) keys.push(key);
    }
    for (const key of keys) window.localStorage.removeItem(key);
    window.localStorage.removeItem(OWNER);
  } catch {
    // No storage: there is nothing kept.
  }
}
