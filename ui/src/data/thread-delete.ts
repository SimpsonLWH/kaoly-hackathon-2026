import { useQuery } from "../backend/react";
import { api } from "./backend";

/** Whether Delete thread is on for you (convex/threads.ts canDelete): the server's own flag, so the button never shows when
 * the server would refuse. False while loading. */
export function useCanDeleteThread(): boolean {
  return useQuery(api.threads.canDelete, {}) === true;
}
