// Small in-memory lists kept for a few seconds (the search window's people and routines). They belong to whoever is signed in, so sign-out
// clears them all: the next person to sign in on this page never sees the last one's lists.
const resets: (() => void)[] = [];

export function clearSessionCaches(): void {
  for (const reset of resets) reset();
}

/** Remembers one async list for `ttlMs`; `clearSessionCaches` forgets it at once. */
export function cached<T>(load: () => Promise<T>, ttlMs = 30_000): () => Promise<T> {
  let at = 0;
  let value: Promise<T> | null = null;
  resets.push(() => {
    value = null;
    at = 0;
  });
  return () => {
    if (!value || Date.now() - at > ttlMs) {
      at = Date.now();
      value = load().catch((err: unknown) => {
        value = null;
        throw err;
      });
    }
    return value;
  };
}
