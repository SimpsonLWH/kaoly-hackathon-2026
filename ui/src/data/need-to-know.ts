import { useMutation, useQuery } from "../backend/react";
import { makeFunctionReference } from "../backend/server";
import type { NeedItem } from "../threads-types";

// What waits on you (convex/needToKnow.ts `list`, `resolve`), live: the list updates by itself when a card is decided or a result is read,
// so there is nothing to reload. `undefined` while it loads.

type Feed = { items: NeedItem[]; attention: number };

const listRef = makeFunctionReference<"query", Record<string, never>, Feed>("needToKnow:list");
const resolveRef = makeFunctionReference<"mutation", { key: string }, { ok: true }>("needToKnow:resolve");

export function useNeedToKnow(): Feed | undefined {
  return useQuery(listRef, {});
}

export function useResolveNeed(): (key: string) => Promise<{ ok: true }> {
  const resolve = useMutation(resolveRef);
  return (key) => resolve({ key });
}
