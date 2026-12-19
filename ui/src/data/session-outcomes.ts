import { useQuery } from "../backend/react";
import type { Id } from "../backend/data-model";
import type { OutcomeRun } from "../thread-panel-model";
import { api } from "./backend";

/** How each of a thread's recent runs went, newest first (convex/sessionOutcomes.ts), live. Null while loading. */
export function useSessionOutcomes(threadId: string): OutcomeRun[] | null {
  const rows = useQuery(api.sessionOutcomes.listForThread, { threadId: threadId as Id<"threads"> }) as
    | OutcomeRun[]
    | undefined;
  return rows ?? null;
}
