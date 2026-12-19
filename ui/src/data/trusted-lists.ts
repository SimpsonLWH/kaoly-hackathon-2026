import { useMutation, useQuery } from "../backend/react";
import { makeFunctionReference } from "../backend/server";
import { useCallback, useState } from "react";
import { plainError } from "../request";
import type { ListMode, Suggestion, TrustedList } from "../trusted-model";
import { api } from "./backend";

// The owner's trusted lists (convex/trustedLists.ts), live. Every change is the owner's own, saved whole by its name; a refusal
// is put in plain words (the server says which entry is wrong).

export function useTrustedLists() {
  const lists = useQuery(api.trustedLists.list, {}) as TrustedList[] | undefined;
  const saveList = useMutation(api.trustedLists.save);
  const removeList = useMutation(api.trustedLists.remove);
  const [problem, setProblem] = useState<string | null>(null);
  const run = useCallback(async (go: () => Promise<unknown>): Promise<boolean> => {
    setProblem(null);
    try {
      await go();
      return true;
    } catch (err) {
      setProblem(plainError(err));
      return false;
    }
  }, []);
  return {
    lists,
    problem,
    setProblem,
    save: (list: Omit<TrustedList, "updatedAt">) => run(() => saveList(list)),
    remove: (name: string) => run(() => removeList({ name })),
  };
}

// The groups your AI employee suggests, and trusting one (convex/trustedLists.ts `suggestions`, `acceptSuggestion`). Only used while the
// "trusted-suggestions" switch is on, so a page without that backend never asks for it.
const suggestionsRef = makeFunctionReference<"query", Record<string, never>, Suggestion[]>("trustedLists:suggestions");
const acceptRef = makeFunctionReference<"mutation", { id: string; mode: ListMode; agentKeys: string[] }, null>(
  "trustedLists:acceptSuggestion",
);

export function useSuggestions(on: boolean) {
  const found = useQuery(suggestionsRef, on ? {} : "skip");
  const accept = useMutation(acceptRef);
  const [problem, setProblem] = useState<string | null>(null);
  return {
    suggestions: found ?? [],
    problem,
    accept: async (s: Suggestion, mode: ListMode, agentKeys: string[]) => {
      setProblem(null);
      try {
        await accept({ id: s.id, mode, agentKeys });
      } catch (err) {
        setProblem(plainError(err));
      }
    },
  };
}
