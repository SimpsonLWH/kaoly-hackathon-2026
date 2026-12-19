import { useMutation, useQuery } from "../backend/react";
import type { Id } from "../backend/data-model";
import { api } from "./backend";

/** Whether the owner's channels hear about this thread (convex/threadPreferences.ts, parity 5.12): live, null while loading. A muted thread still gets its messages. */
export function useThreadMute(threadId: string): { muted: boolean | null; set: (muted: boolean) => Promise<unknown> } {
  const id = threadId as Id<"threads">;
  const pref = useQuery(api.threadPreferences.get, { threadId: id });
  const update = useMutation(api.threadPreferences.update);
  return {
    muted: pref === undefined ? null : pref ? pref.mode === "muted" : false,
    set: (muted) => update({ threadId: id, mode: muted ? "muted" : "all" }),
  };
}
