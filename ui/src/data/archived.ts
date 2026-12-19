import { usePaginatedQuery } from "../backend/react";
import { useMemo } from "react";
import type { ThreadRow } from "../threads-types";
import { threadRow } from "./adapt";
import { api } from "./backend";

// The threads you have archived, newest first, a page at a time (convex/threads.ts `listArchived`). Asked only while the Archived list is open.
export function useArchivedThreads(on: boolean): {
  rows: ThreadRow[] | null;
  more: boolean;
  /** Every page has been read, so an empty list really is empty. */
  done: boolean;
  loadMore: () => void;
} {
  const { results, status, loadMore } = usePaginatedQuery(api.threads.listArchived, on ? {} : "skip", {
    initialNumItems: 30,
  });
  const rows = useMemo(
    () => (!on || status === "LoadingFirstPage" ? null : results.map((t) => threadRow(t))),
    [on, results, status],
  );
  return { rows, more: status === "CanLoadMore", done: status === "Exhausted", loadMore: () => loadMore(30) };
}
