import { useMutation, useQuery } from "../backend/react";
import { useCallback, useMemo } from "react";
import type { Id } from "../backend/data-model";
import { api } from "./backend";

// The unsent message kept for the owner on the server (convex/drafts.ts), so it follows them to another browser or device. The
// composer keeps its browser copy as the offline fallback. `value` is undefined until it is read, null when there is none.

export interface ServerDraft {
  value: string | null | undefined;
  save: (text: string) => void;
  /** The message was sent: the draft is dropped. */
  clear: () => void;
}

/** The draft for a thread, or for the home box when `threadId` is left out. A failed write is dropped: the browser copy remains. */
export function useServerDraft(threadId?: string): ServerDraft {
  const id = threadId;
  const value = useQuery(api.drafts.get, id === undefined ? {} : { threadId: id });
  const set = useMutation(api.drafts.set);
  const drop = useMutation(api.drafts.clear);
  // Stable, so a live update of the value never re-arms the composer's pending write.
  const save = useCallback(
    (text: string) => {
      set(id === undefined ? { text } : { threadId: id, text }).catch(() => undefined);
    },
    [set, id],
  );
  const clear = useCallback(() => {
    drop(id === undefined ? {} : { threadId: id as Id<"threads"> }).catch(() => undefined);
  }, [drop, id]);
  return useMemo(() => ({ value, save, clear }), [value, save, clear]);
}
