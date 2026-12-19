import { useMutation, useQuery } from "../backend/react";
import type { FunctionReturnType } from "../backend/server";
import { useEffect } from "react";
import { api } from "./backend";

// A routine's recent runs (convex/routineRuns.ts `list`), newest first: when each ran, how it started and what it said.

export type RoutineRun = FunctionReturnType<typeof api.routineRuns.list>[number];

/** Null while loading. */
export function useRoutineRuns(routineId: string): RoutineRun[] | null {
  const runs = useQuery(api.routineRuns.list, { routineId: routineId as never });
  return runs ?? null;
}

/** Opening a routine's page reads its results: they stop counting as new on the Powers badge. */
export function useReadRoutineResults(routineId: string): void {
  const markRead = useMutation(api.routineResults.markRoutineRead);
  useEffect(() => {
    // Best effort: the badge is only a count, so a failure here is not worth showing.
    void markRead({ routineId: routineId as never }).catch(() => undefined);
  }, [markRead, routineId]);
}
