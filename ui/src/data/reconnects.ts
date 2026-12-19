import { useQuery } from "../backend/react";
import { useMemo } from "react";
import { api } from "./backend";

/** A run waiting for you to reconnect an account (convex/attention.ts `waiting`). */
export interface ReconnectRow {
  runId: string;
  connectionId: string;
  provider: string;
  accountEmail: string;
}

/** The accounts this thread's run needs back, live. Reconnecting resumes the run on its own, so the card leaves by itself. */
export function useThreadReconnects(threadId: string): ReconnectRow[] {
  const rows = useQuery(api.attention.waiting, {});
  return useMemo(() => (rows ?? []).filter((r: any) => r.threadId === threadId), [rows, threadId]);
}
