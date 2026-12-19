import { useQuery } from "../backend/react";
import { api } from "./backend";

/** The routine's own email address, or null when it has none (or the feature is off for the owner). Undefined while loading. */
export function useRoutineAddress(routineId: string): string | null | undefined {
  return useQuery(api.routineEmail.get, { routineId: routineId as never }) as string | null | undefined;
}
