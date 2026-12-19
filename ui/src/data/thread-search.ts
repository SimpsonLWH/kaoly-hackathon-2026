import type { Id } from "../backend/data-model";
import type { ThreadMatch } from "../shared/searchTypes";
import type { SearchMatch } from "../threads-types";
import { api, convexClient } from "./backend";

// Find in this thread (convex/search.ts `inThread`): the finished messages of one thread that hold the words, newest first, turned into
// the rows the find window draws. `agentName` is what the AI employee is called; your own words read as "You".
export function matchesFrom(found: readonly ThreadMatch[], agentName: string): SearchMatch[] {
  return found.map((m) => ({
    id: m.messageId,
    author: m.role === "user" ? "You" : agentName,
    text: m.snippet,
    at: m.at,
    kind: "message",
  }));
}

export async function searchThread(threadId: string, text: string, agentName: string): Promise<SearchMatch[]> {
  const found = await convexClient().query(api.search.inThread, { threadId: threadId as Id<"threads">, query: text });
  return matchesFrom(found, agentName);
}
