import { useSyncExternalStore } from "react";
import type { PendingMessage } from "./adapt";

// Messages you sent that are on their way, per thread, so they show the moment you press Send. Each one
// leaves when its send settles; adapt.ts also hides one as soon as the server lists the same client id.

const NONE: PendingMessage[] = [];

export function createPending() {
  let byThread: Record<string, PendingMessage[]> = {};
  const listeners = new Set<() => void>();
  const emit = () => {
    for (const l of listeners) l();
  };
  return {
    get: (threadId: string): PendingMessage[] => byThread[threadId] ?? NONE,
    add(threadId: string, message: PendingMessage) {
      byThread = { ...byThread, [threadId]: [...(byThread[threadId] ?? []), message] };
      emit();
    },
    remove(threadId: string, clientMessageId: string) {
      byThread = {
        ...byThread,
        [threadId]: (byThread[threadId] ?? []).filter((m) => m.clientMessageId !== clientMessageId),
      };
      emit();
    },
    /** Forgets every message on its way: on sign-out, so the next person never sees them. */
    clear() {
      byThread = {};
      emit();
    },
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

export type Pending = ReturnType<typeof createPending>;

export function usePendingMessages(pending: Pending, threadId: string): PendingMessage[] {
  return useSyncExternalStore(pending.subscribe, () => pending.get(threadId));
}
