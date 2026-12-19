import { useMutation, useQuery } from "../backend/react";
import type { FunctionReturnType } from "../backend/server";
import { api } from "./backend";

// A routine's own memories (convex/routineMemory.ts): what the owner told it to remember for itself alone.
export type RoutineMemory = FunctionReturnType<typeof api.routineMemory.list>[number];

/** The routine's memories, newest first. Undefined while loading. */
export function useRoutineMemories(routineId: string): RoutineMemory[] | undefined {
  return useQuery(api.routineMemory.list, { routineId: routineId as never });
}

/** Forgets one of them. The tap is the owner's consent; throws the backend's plain sentence on a refusal. */
export function useForgetRoutineMemory(routineId: string) {
  const forget = useMutation(api.routineMemory.forget);
  return (claimId: string) => forget({ routineId: routineId as never, claimId: claimId as never });
}
