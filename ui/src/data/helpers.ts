import { useQuery } from "../backend/react";
import { useMemo } from "react";
import type { Id } from "../backend/data-model";
import { type HelperRow, inOrder } from "../helpers-model";
import { api } from "./backend";

/** The helpers called in from a thread, working ones first (convex/subagents.ts `listForThread`), live. Null while loading. */
export function useThreadHelpers(threadId: string): HelperRow[] | null {
  const rows = useQuery(api.subagents.listForThread, { threadId: threadId as Id<"threads"> }) as
    | HelperRow[]
    | undefined;
  return useMemo(() => (rows === undefined ? null : inOrder(rows)), [rows]);
}
