import { useQuery } from "../backend/react";
import type { Id } from "../backend/data-model";
import { api } from "./backend";

// The messages typed while a reply was being made, waiting to go out in order (convex/followUps.ts, run-engine spec R9). Live: a second tab
// shows the same chips.

export interface QueuedMessage {
  id: string;
  text: string;
  /** "Send now" was pressed: it goes before the others. */
  first: boolean;
  /** Sent while the browser works: Pemblo reads it at its next step, so there is nothing to send now. */
  steer: boolean;
}

export function useFollowUps(threadId: string): QueuedMessage[] {
  const rows = useQuery(api.followUps.list, { threadId: threadId as Id<"threads"> });
  return (rows ?? []).map((r: any) => ({ id: r._id, text: r.text, first: r.first, steer: r.steer }));
}
