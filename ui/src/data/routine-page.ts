import { useMutation, useQuery } from "../backend/react";
import type { FunctionReturnType } from "../backend/server";
import { useCallback } from "react";
import { useLoad } from "../powers-parts";
import { api, convexClient } from "./backend";

// One routine's page, live (convex/routinePage.ts, routineEdit.ts, routineHistory.ts, routineRuns.ts, toolRender.ts, routines.ts).
// The page itself is read once and again after each change, so a missing or deleted routine is a plain line, not a thrown error.

export type RoutinePage = FunctionReturnType<typeof api.routinePage.get>;
export type RoutineVersions = FunctionReturnType<typeof api.routineHistory.versions>;
export type RoutineSpend = FunctionReturnType<typeof api.routineHistory.spend>;
export type RunCall = FunctionReturnType<typeof api.toolRender.forRun>[number];
export type SettingView = RoutinePage["settings"][number];
export type Delivery = RoutinePage["delivery"];

/** The routine's page. `data` is null while loading; `error` is the backend's sentence; `reload` reads it again. */
export function useRoutinePage(id: string) {
  return useLoad<RoutinePage>(
    () =>
      convexClient()
        .query(api.routinePage.get, { routineId: id as never })
        .catch((err: unknown) => {
          throw routineLoadError(err);
        }),
    id,
  );
}

export const ROUTINE_GONE = "There is no such routine.";

/** An address that isn't a routine's id at all (mistyped, or not ours) fails the argument check before the page's own sentence; both read as "no such routine". */
export function routineLoadError(err: unknown): unknown {
  const text = err instanceof Error ? err.message : "";
  return /ArgumentValidationError|does not match validator|Invalid argument/i.test(text)
    ? new Error(ROUTINE_GONE)
    : err;
}

/** Every saved version, newest first. Null while loading. */
export function useRoutineVersions(id: string): RoutineVersions | null {
  return useQuery(api.routineHistory.versions, { routineId: id as never }) ?? null;
}

/** What the routine's runs cost over the last 30 days. Null while loading. */
export function useRoutineSpend(id: string): RoutineSpend | null {
  return useQuery(api.routineHistory.spend, { routineId: id as never }) ?? null;
}

/** The calls one run made. Null while loading, and while no run is open. */
export function useRunCalls(runId: string | null): RunCall[] | null {
  return useQuery(api.toolRender.forRun, runId ? { runId: runId as never } : "skip") ?? null;
}

export type RoutineChanges = {
  name?: string;
  settings?: Record<string, unknown>;
  mode?: "auto" | "ask_first";
  delivery?: Delivery;
  /** The whole trigger list from the Advanced page; it replaces the version's triggers. */
  triggers?: RoutinePage["triggers"];
  accountScope?: "all" | "trigger" | "selected";
  accountIds?: string[];
};

/** What the owner does on the page. Each one throws the backend's plain sentence on a refusal. */
export function useRoutinePageActions(id: string) {
  const save = useMutation(api.routineEdit.save);
  const setEnabled = useMutation(api.routines.setEnabled);
  const runNow = useMutation(api.routines.runNow);
  const setAppearance = useMutation(api.routines.setAppearance);
  const remove = useMutation(api.routines.remove);
  const update = useMutation(api.stockRoutines.acceptUpgrade);
  return {
    save: useCallback(
      (expectedVersion: number, changes: RoutineChanges) =>
        save({ routineId: id as never, expectedVersion, ...changes }),
      [save, id],
    ),
    setEnabled: useCallback((enabled: boolean) => setEnabled({ routineId: id as never, enabled }), [setEnabled, id]),
    run: useCallback(async () => {
      const result = await runNow({ routineId: id as never, requestId: crypto.randomUUID() });
      if (!result.ok) throw new Error(result.reason || "That routine can't run right now.");
      return "queued" in result ? ({ queued: true, message: result.message } as const) : ({ queued: false } as const);
    }, [runNow, id]),
    setLook: useCallback(
      (look: { icon: string; color: string }) => setAppearance({ routineId: id as never, ...look }),
      [setAppearance, id],
    ),
    remove: useCallback(() => remove({ routineId: id as never }), [remove, id]),
    /** The owner's yes to a newer version. False when there was nothing to update. */
    update: useCallback(async () => (await update({ routineId: id as never })).ok, [update, id]),
  };
}
