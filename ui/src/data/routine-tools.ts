import { useMutation, useQuery } from "../backend/react";
import { makeFunctionReference } from "../backend/server";
import { useCallback, useMemo, useState } from "react";
import { plainError } from "../request";
import type { RoutineToolMode, RoutineToolRow } from "../routine-tools-model";
import { api } from "./backend";

// One routine's tool permissions (convex/toolModes.ts `listForRoutine`, `setRoutineToolMode`), live. A refusal comes back as a
// sentence and is shown as it is; the live mode comes back with the list.

const listRef = makeFunctionReference<"query", { routineId: string }, RoutineToolRow[]>("toolModes:listForRoutine");
const setRef = makeFunctionReference<"mutation", { routineId: string; tool: string; mode: RoutineToolMode }, null>(
  "toolModes:setRoutineToolMode",
);

export function useRoutineTools(routineId: string) {
  const rows = useQuery(listRef, { routineId });
  const routines = useQuery(api.routines.list, { paginationOpts: { numItems: 100, cursor: null } });
  const name = useMemo(
    () => (routines?.page as { _id: string; name: string }[] | undefined)?.find((r) => r._id === routineId)?.name,
    [routines, routineId],
  );
  const set = useMutation(setRef);
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState<ReadonlySet<string>>(new Set());
  const change = useCallback(
    /** Sets one tool's mode; false when it did not go through (the reason is in `problem`). */
    async (tool: string, mode: RoutineToolMode): Promise<boolean> => {
      setProblem(null);
      setBusy((b) => new Set(b).add(tool));
      try {
        await set({ routineId, tool, mode });
        return true;
      } catch (err) {
        setProblem(plainError(err));
        return false;
      } finally {
        setBusy((b) => {
          const next = new Set(b);
          next.delete(tool);
          return next;
        });
      }
    },
    [set, routineId],
  );
  return { rows, name, problem, busy, change };
}
