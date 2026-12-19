import { useMutation, usePaginatedQuery } from "../backend/react";
import { useContext } from "react";
import type { Id } from "../backend/data-model";
import { plainError } from "../request";
import { api } from "./backend";
import { TeamsOnContext } from "./teams";

// A team's chats (convex/threads.ts listTeam, create): newest activity first, a page at a time. Only an active member of the team can read or start
// one; the server refuses anyone else.
export interface TeamThreadRow {
  id: string;
  title: string;
  updatedAt: number;
  pinned: boolean;
}

export function useTeamThreads(teamId: Id<"teams">) {
  const on = useContext(TeamsOnContext) !== false;
  const r = usePaginatedQuery(api.threads.listTeam, on ? { teamId } : "skip", { initialNumItems: 20 });
  const start = useMutation(api.threads.create);
  return {
    rows:
      r.status === "LoadingFirstPage"
        ? undefined
        : (r.results as { _id: string; title: string; updatedAt: number; pinned: boolean }[]).map(
            (t): TeamThreadRow => ({ id: t._id, title: t.title, updatedAt: t.updatedAt, pinned: t.pinned }),
          ),
    more: r.status === "CanLoadMore",
    loadMore: () => r.loadMore(20),
    /** The new chat's id, or the plain reason it didn't start. */
    startChat: async (title: string): Promise<{ id: string } | { problem: string }> => {
      try {
        return { id: String(await start({ title, teamId })) };
      } catch (err) {
        return { problem: plainError(err) };
      }
    },
  };
}
