import { useMutation, useQuery } from "../backend/react";
import { useCallback, useState } from "react";
import { plainError } from "../request";
import { settingChanged } from "./analytics";
import { api } from "./backend";

// What your AI employee remembers for you, as a list you can add to and take from (convex/memoryNotes.ts), live. Null while loading.
// A refusal (empty, too long, private details) is shown in the backend's own plain words.

export interface MemoryNote {
  id: string;
  kind: "fact" | "preference" | "rule";
  text: string;
  createdAt: number;
}

// What the backend says when the memory is no longer there to forget (convex/memoryNotes.ts `remove`).
const GONE = ["That isn't one of the things listed here.", "You're not allowed to do that."];

export function useMemoryNotes() {
  const notes = useQuery(api.memoryNotes.list, {}) as MemoryNote[] | undefined;
  const addNote = useMutation(api.memoryNotes.add);
  const removeNote = useMutation(api.memoryNotes.remove);
  const [problem, setProblem] = useState<string | null>(null);
  const [removeProblem, setRemoveProblem] = useState<string | null>(null);
  const add = useCallback(
    /** True when it was saved. */
    async (text: string): Promise<boolean> => {
      setProblem(null);
      try {
        await addNote({ text });
        settingChanged("memory");
        return true;
      } catch (err) {
        setProblem(plainError(err));
        return false;
      }
    },
    [addNote],
  );
  const remove = useCallback(
    async (id: string): Promise<void> => {
      setRemoveProblem(null);
      try {
        await removeNote({ id: id as never });
      } catch (err) {
        const words = plainError(err);
        // Already forgotten (in a chat, or by an earlier click): that is what was asked for.
        if (!GONE.includes(words)) setRemoveProblem(words);
      }
    },
    [removeNote],
  );
  const clearProblem = useCallback(() => setProblem(null), []);
  return { notes: notes ?? null, problem, removeProblem, clearProblem, add, remove };
}
