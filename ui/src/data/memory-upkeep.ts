import { useMutation, useQuery } from "../backend/react";
import { useCallback, useState } from "react";
import { plainError } from "../request";
import { api } from "./backend";

// Whether the overnight memory upkeep is paused (convex/memorySettings.ts). Null while loading.
export function useMemoryUpkeep() {
  const paused = useQuery(api.memorySettings.getPaused, {}) as boolean | undefined;
  const set = useMutation(api.memorySettings.setPaused);
  const [problem, setProblem] = useState<string | null>(null);
  const setPaused = useCallback(
    async (next: boolean) => {
      setProblem(null);
      try {
        await set({ paused: next });
      } catch (err) {
        setProblem(plainError(err));
      }
    },
    [set],
  );
  return { paused: paused ?? null, problem, setPaused };
}
