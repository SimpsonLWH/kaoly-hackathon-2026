// Route glue for the hire vote: the choke points from the index, and the Parts coordinator's own hire as the parts path.
import { loadIndex } from "@/lib/data";
import { hireParts } from "@/lib/parts/hire";
import { consumePending } from "@/lib/dispatch/consume";
import { loadTables, store } from "@/lib/parts/runtime";
import { chokePoints } from "./evidence";
import { closeVote } from "./vote";

export const hireStore = store;

export function currentChokePoints() {
  return chokePoints(loadIndex("contracts"));
}

/** Close the vote and hire the winner. The parts path runs the same hire as POST /api/hire, shared with every visitor. */
export async function closeAndHire() {
  const s = store();
  const now = new Date().toISOString();
  return closeVote(s, currentChokePoints(), {
    now,
    hireParts: async () => {
      const t = loadTables();
      await hireParts(s, { tables: t, now, session_id: null });
      await consumePending(s, t, now);
    },
  });
}
