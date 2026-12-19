import type { OptimisticUpdate } from "../backend/browser";
import { optimisticallyUpdateValueInPaginatedQuery, useMutation, usePaginatedQuery, useQuery } from "../backend/react";
import { useCallback, useEffect, useMemo } from "react";
import type { Routine } from "../powers-types";
import { api } from "./backend";

// Routines (convex/routines.ts, convex/stockRoutines.ts), live: the owner's routines, the ready-made ones they can turn on, and the
// switches. The Powers list keeps the shape it was drawn with, so each routine is turned into it here.

type RoutineDoc = {
  _id: string;
  _creationTime: number;
  name: string;
  description?: string;
  icon?: string;
  color?: string;
  enabled: boolean;
  currentVersion: number;
  updatedAt?: number;
};

export type StockRoutine = {
  slug: string;
  name: string;
  description: string;
  icon: string;
  onByDefault: boolean;
  routineId?: string;
  enabled: boolean;
};

export function toRoutine(d: RoutineDoc): Routine {
  const stamp = d.updatedAt ?? d._creationTime;
  return {
    id: d._id,
    ownerId: "",
    name: d.name,
    goal: d.description ?? "",
    enabled: d.enabled,
    version: d.currentVersion,
    source: null,
    webhook: null,
    createdAt: d._creationTime,
    updatedAt: stamp,
    triggers: [],
    steps: [],
    tools: {},
    mode: "human",
    callable: [],
    ...(d.icon && d.color ? { look: { icon: d.icon, color: d.color } } : {}),
  };
}

/** Every routine of the owner, newest first. Null while loading. Pages are read one after another until none is left. */
export function useRoutines(): Routine[] | null {
  const { results, status, loadMore } = usePaginatedQuery(api.routines.list, {}, { initialNumItems: 50 });
  useEffect(() => {
    if (status === "CanLoadMore") loadMore(50);
  }, [status, loadMore]);
  return useMemo(
    () => (status === "LoadingFirstPage" ? null : (results as unknown as RoutineDoc[]).map(toRoutine)),
    [results, status],
  );
}

/** The ready-made routines. Null while loading. */
export function useStockRoutines(): StockRoutine[] | null {
  const rows = useQuery(api.stockRoutines.list, {}) as StockRoutine[] | undefined;
  return rows ?? null;
}

/** Moves one routine's switch in the cached list at once; Convex undoes it if the backend refuses. */
export const switchRoutine: OptimisticUpdate<{ routineId: string; enabled: boolean }> = (
  store,
  { routineId, enabled },
) => {
  optimisticallyUpdateValueInPaginatedQuery(store, api.routines.list, {}, (r) =>
    r._id === routineId ? { ...r, enabled } : r,
  );
};

/** The things the owner does to routines in the list. Each throws the backend's plain sentence on a refusal. */
export function useRoutineActions() {
  // The switch moves at once; if the backend refuses, Convex puts it back and the caller shows the refusal.
  const setEnabledBase = useMutation(api.routines.setEnabled);
  const setEnabled = useMemo(() => setEnabledBase.withOptimisticUpdate(switchRoutine), [setEnabledBase]);
  const runNow = useMutation(api.routines.runNow);
  const remove = useMutation(api.routines.remove);
  const turnOn = useMutation(api.stockRoutines.turnOn);
  return {
    setEnabled: useCallback(
      (id: string, enabled: boolean) => setEnabled({ routineId: id as never, enabled }),
      [setEnabled],
    ),
    run: useCallback(
      async (id: string) => {
        const result = await runNow({ routineId: id as never, requestId: crypto.randomUUID() });
        if (!result.ok) throw new Error(result.reason || "That routine can't run right now.");
        return "queued" in result ? ({ queued: true, message: result.message } as const) : ({ queued: false } as const);
      },
      [runNow],
    ),
    remove: useCallback((id: string) => remove({ routineId: id as never }), [remove]),
    turnOnStock: useCallback((slug: string) => turnOn({ slug }), [turnOn]),
  };
}

/** The owner's routines for the composer's @ menu, newest first (the first 100). Empty while loading. */
export function useMentionRoutines(): { id: string; name: string }[] {
  const page = useQuery(api.routines.list, { paginationOpts: { numItems: 100, cursor: null } });
  return useMemo(
    () => ((page?.page ?? []) as { _id: string; name: string }[]).map((r) => ({ id: r._id, name: r.name })),
    [page],
  );
}
