import { useMutation, useQuery } from "../backend/react";
import type { FunctionReturnType } from "../backend/server";
import { useCallback } from "react";
import { api } from "./backend";

// The Advanced page's extra reads and calls: the trigger kinds on offer (convex/routineTriggerKinds.ts) and the routine's web address
// (convex/routineWebhook.ts). The page itself and its save are in data/routine-page.ts.

export type TriggerKind = FunctionReturnType<typeof api.routineTriggerKinds.list>[number];

/** The kinds a routine can be given today, in picker order. Null while loading. */
export function useTriggerKinds(): TriggerKind[] | null {
  return useQuery(api.routineTriggerKinds.list, {}) ?? null;
}

export type WebhookState = { on: boolean; lastHitAt: number | null };

/** Whether the routine's web address is on, and when another app last used it. Null while loading; null too when it can't be read. */
export function useWebhook(id: string, skip: boolean): WebhookState | null {
  return useQuery(api.routineWebhook.get, skip ? "skip" : { routineId: id as never }) ?? null;
}

/** Turn it on, make a new key, or turn it off. On and new key return the path once; the key is not kept anywhere. */
export function useWebhookActions(id: string) {
  const enable = useMutation(api.routineWebhook.enable);
  const rotate = useMutation(api.routineWebhook.rotate);
  const disable = useMutation(api.routineWebhook.disable);
  return {
    enable: useCallback(() => enable({ routineId: id as never }), [enable, id]),
    rotate: useCallback(() => rotate({ routineId: id as never }), [rotate, id]),
    disable: useCallback(() => disable({ routineId: id as never }), [disable, id]),
  };
}
