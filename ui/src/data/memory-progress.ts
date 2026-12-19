import { useQuery } from "../backend/react";
import { api } from "./backend";

/** True while Pemblo is still reading the person's first mail and calendar (convex/memoryProgress.ts). False while loading. */
export function useGettingToKnow(): boolean {
  return useQuery(api.memoryProgress.gettingToKnow, {}) === true;
}
