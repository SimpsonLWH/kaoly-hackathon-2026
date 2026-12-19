import { useMutation, useQuery } from "../backend/react";
import { useCallback, useMemo, useState } from "react";
import type { Level } from "../can-do-model";
import { plainError } from "../request";
import { settingChanged } from "./analytics";
import { api } from "./backend";

// What your AI employee can do (convex/canDo.ts), live: each action and how much it may do on its own, the things that always ask, and
// what it did on its own this week. A level is saved by the action's id; a refusal is put in plain words.

export interface ServerAction {
  id: string;
  /** False until the tool behind it exists: shown as "Coming soon". */
  available: boolean;
  levels: Level[];
  level: Level;
}
export interface LockedAsk {
  id: string;
  title: string;
  line?: string;
}
export interface DoneOnItsOwn {
  at: number;
  tool: string;
  title: string;
  authorisedBy: string;
  lists: string[];
  touched: string[];
  /** A subject or title, so the row says more than the kind of act. Null when the act has neither. */
  about?: string | null;
  status: "done" | "failed" | "pending";
  undoable: boolean;
  undo?: { text: string };
}

export function useCanDo() {
  const actions = useQuery(api.canDo.actions, {}) as ServerAction[] | undefined;
  const locked = useQuery(api.canDo.locked, {}) as LockedAsk[] | undefined;
  const feed = useQuery(api.canDo.onItsOwn, {}) as DoneOnItsOwn[] | undefined;
  // The level moves on the page at once; Convex puts it back if the backend refuses, and `problem` says why.
  const setLevelBase = useMutation(api.canDo.setActionLevel);
  const setLevel = useMemo(
    () =>
      setLevelBase.withOptimisticUpdate((store, { id, level }) => {
        const now = store.getQuery(api.canDo.actions, {});
        if (now) {
          store.setQuery(
            api.canDo.actions,
            {},
            (now as ServerAction[]).map((a) => (a.id === id ? { ...a, level } : a)) as never,
          );
        }
      }),
    [setLevelBase],
  );
  const [problem, setProblem] = useState<string | null>(null);
  /** Saves one action's level; false when it did not go through (the reason is in `problem`). */
  const onLevel = useCallback(
    async (id: string, level: Level): Promise<boolean> => {
      setProblem(null);
      try {
        await setLevel({ id, level });
        settingChanged("permissions");
        return true;
      } catch (err) {
        setProblem(plainError(err));
        return false;
      }
    },
    [setLevel],
  );
  return { actions, locked, feed, problem, onLevel };
}
