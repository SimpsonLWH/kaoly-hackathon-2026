import type { ConvexReactClient } from "../backend/react";
import { type FunctionReference, getFunctionName } from "../backend/server";

// For tests only: a stand-in for the Convex client that the real convex/react hooks (useQuery,
// usePaginatedQuery) run against. Each query is answered by a handler, by function name ("threads:get").
// A handler returns the result, undefined (still loading) or an Error (the query refused).

type Handler = (args: Record<string, unknown>) => unknown;

export function fakeConvex(handlers: Record<string, Handler>) {
  // Listeners by query name, so a live update can reach one query and not the others.
  const listeners = new Map<string, Set<() => void>>();
  const watched: { name: string; args: Record<string, unknown> }[] = [];
  const connection = { isWebSocketConnected: true, hasEverConnected: true, hasInflightRequests: false };
  const client = {
    logger: { log() {}, warn() {}, error() {} },
    connectionState: () => connection,
    subscribeToConnectionState: () => () => undefined,
    // A mutation is answered by the handler of its name too, so a test can see what the screen sent.
    async mutation(mutation: FunctionReference<"mutation"> | string, args: Record<string, unknown> = {}) {
      const name = typeof mutation === "string" ? mutation : getFunctionName(mutation);
      return handlers[name]?.(args);
    },
    watchQuery(query: FunctionReference<"query">, args: Record<string, unknown> = {}) {
      const name = getFunctionName(query);
      watched.push({ name, args });
      return {
        onUpdate(listener: () => void) {
          const set = listeners.get(name) ?? new Set<() => void>();
          set.add(listener);
          listeners.set(name, set);
          return () => set.delete(listener);
        },
        localQueryResult() {
          const result = handlers[name]?.(args);
          if (result instanceof Error) throw result;
          return result;
        },
        journal: () => undefined,
      };
    },
  };
  return {
    client: client as unknown as ConvexReactClient,
    /** Every query the hooks subscribed to, in order. */
    watched,
    /** Tells the hooks their queries changed, as a live update from the server would. With a name, only that
     * query's hooks hear it, so a test can show that one query's update reaches the screen by itself. */
    update(name?: string) {
      for (const [queryName, set] of listeners) {
        if (name !== undefined && queryName !== name) continue;
        for (const listener of set) listener();
      }
    },
  };
}

/** A messages.list handler over `all` (newest first), paged by a numeric cursor, as the server pages. */
export function pagedMessages(all: unknown[]) {
  return (args: Record<string, unknown>) => {
    const { numItems, cursor } = args.paginationOpts as { numItems: number; cursor: string | null };
    const start = cursor ? Number(cursor) : 0;
    const end = start + numItems;
    return { page: all.slice(start, end), isDone: end >= all.length, continueCursor: String(end) };
  };
}
