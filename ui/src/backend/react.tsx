// The hooks the screens call. They keep the shapes the screens were written against, and read the
// fixtures through ./store instead of a server. A mutation moves what is in memory, so a switch flips and
// a row disappears while you watch; a reload brings the fixtures back as they were.

import { type ReactNode, useCallback, useMemo, useRef, useState, useSyncExternalStore } from "react";
import type { OptimisticLocalStore, OptimisticUpdate } from "./browser";
import { run } from "./mock-data";
import { type FunctionReference, type FunctionReturnType, getFunctionName } from "./server";
import { LIVE_WRITES } from "./live";
import { LOADING_LIST, read, readList, refreshLive, subscribe, updateEvery, write } from "./store";

/** A write: the live API for the names ./live covers (then every live query refreshes), else the fixtures. */
async function runAny(name: string, args: Record<string, unknown>): Promise<Any> {
  const live = LIVE_WRITES[name];
  if (!live) return run(name, args);
  try {
    return await live(args);
  } finally {
    refreshLive();
  }
}

/** Passed in place of arguments to hold a query back until the screen has what it needs. */
type Skip = "skip";

// biome-ignore lint/suspicious/noExplicitAny: a reference answers with whatever its fixture holds.
type Any = any;

const EMPTY: unknown[] = [];

/** One query, live. Undefined while it has no answer, as it is before a server replies. */
export function useQuery<Ref extends FunctionReference<"query">>(
  ref: Ref,
  args?: Ref["_args"] | Skip,
): FunctionReturnType<Ref> | undefined {
  const asked = args === "skip" ? null : JSON.stringify(args ?? {});
  const snapshot = useCallback(
    () => (asked === null ? undefined : read(ref, args)),
    // biome-ignore lint/correctness/useExhaustiveDependencies: `asked` stands for the arguments by value.
    [ref, asked],
  );
  return useSyncExternalStore(subscribe, snapshot) as FunctionReturnType<Ref> | undefined;
}

/** Several queries at once, by the caller's own names for them. */
export function useQueries(
  queries: Record<string, { query: FunctionReference<"query">; args?: Any }>,
): Record<string, Any> {
  const asked = Object.entries(queries)
    .map(([name, q]) => `${name}=${getFunctionName(q.query)}(${JSON.stringify(q.args ?? {})})`)
    .sort()
    .join("|");
  // The answers are rebuilt only when the set or one of its answers changes, so the object the screen
  // reads stays the same between renders.
  const kept = useRef<{ asked: string; found: Record<string, Any> }>({ asked: "", found: {} });
  return useSyncExternalStore(subscribe, () => {
    const found: Record<string, Any> = {};
    for (const [name, q] of Object.entries(queries)) found[name] = read(q.query, q.args);
    const same =
      kept.current.asked === asked &&
      Object.keys(found).length === Object.keys(kept.current.found).length &&
      Object.entries(found).every(([k, v]) => kept.current.found[k] === v);
    if (!same) kept.current = { asked, found };
    return kept.current.found;
  });
}

export type PaginatedQueryResult = {
  results: Any[];
  status: "LoadingFirstPage" | "CanLoadMore" | "LoadingMore" | "Exhausted";
  isLoading: boolean;
  loadMore: (numItems: number) => void;
};

/** A paged query. The whole list sits in memory; a page is a slice of it. */
export function usePaginatedQuery<Ref extends FunctionReference<"query">>(
  ref: Ref,
  args: Any | Skip,
  options: { initialNumItems: number },
): PaginatedQueryResult {
  const [shown, setShown] = useState(options.initialNumItems);
  const asked = args === "skip" ? null : JSON.stringify(args ?? {});
  const snapshot = useCallback(
    () => (asked === null ? EMPTY : readList(ref, args)),
    // biome-ignore lint/correctness/useExhaustiveDependencies: `asked` stands for the arguments by value.
    [ref, asked],
  );
  const all = useSyncExternalStore(subscribe, snapshot);
  const loadMore = useCallback((numItems: number) => setShown((n) => n + numItems), []);
  return useMemo(() => {
    if (asked === null) return { results: [], status: "LoadingFirstPage", isLoading: false, loadMore };
    if (all === LOADING_LIST) return { results: [], status: "LoadingFirstPage", isLoading: true, loadMore };
    const results = all.slice(0, shown);
    return {
      results,
      status: results.length < all.length ? "CanLoadMore" : "Exhausted",
      isLoading: false,
      loadMore,
    };
  }, [all, shown, asked, loadMore]);
}

// The store an optimistic update writes through. Here its writes are the only writes there are.
const localStore: OptimisticLocalStore = {
  getQuery: (ref, args) => read(ref, args) as Any,
  getAllQueries: () => [],
  setQuery: (ref, args, value) => write(ref, args, value),
};

/** What a mutation hands back: the call itself, and the optimistic form of it. */
type Mutation<Ref extends FunctionReference<"mutation">> = ((
  args?: Ref["_args"],
) => Promise<FunctionReturnType<Ref>>) & {
  withOptimisticUpdate: (update: OptimisticUpdate<Ref["_args"]>) => Mutation<Ref>;
};

function mutationFor<Ref extends FunctionReference<"mutation">>(
  ref: Ref,
  update?: OptimisticUpdate<Ref["_args"]>,
): Mutation<Ref> {
  const call = async (args?: Ref["_args"]) => {
    const given = (args ?? {}) as Record<string, unknown>;
    update?.(localStore, given as Any);
    return runAny(getFunctionName(ref), given) as FunctionReturnType<Ref>;
  };
  const mutation = call as Mutation<Ref>;
  mutation.withOptimisticUpdate = (next) => mutationFor(ref, next);
  return mutation;
}

/** A write. It moves what is in memory and answers at once; nothing leaves the page. */
export function useMutation<Ref extends FunctionReference<"mutation">>(ref: Ref): Mutation<Ref> {
  return useMemo(() => mutationFor(ref), [ref]);
}

/** An action. Like a mutation, with no optimistic form. */
export function useAction<Ref extends FunctionReference<"action">>(
  ref: Ref,
): (args?: Ref["_args"]) => Promise<FunctionReturnType<Ref>> {
  return useMemo(
    () => async (args?: Ref["_args"]) => runAny(getFunctionName(ref), (args ?? {}) as Record<string, unknown>) as Any,
    [ref],
  );
}

/** Moves one record inside a paged query's list, wherever in the list it sits. */
export function optimisticallyUpdateValueInPaginatedQuery(
  _store: OptimisticLocalStore,
  ref: FunctionReference<"query">,
  _args: Any,
  change: (value: Any) => Any,
): void {
  updateEvery(getFunctionName(ref), (value) => (Array.isArray(value) ? value.map((v) => change(v)) : value));
}

const CONNECTED = {
  hasInflightRequests: false,
  isWebSocketConnected: true,
  hasEverConnected: true,
  inflightMutations: 0,
  inflightActions: 0,
  timeOfOldestInflightRequest: null,
};

/** The connection. There is none to drop, so it is always up. */
export function useConvexConnectionState() {
  return CONNECTED;
}

const SIGNED_IN = { isLoading: false, isAuthenticated: true };

/** Whether someone is signed in. This app opens straight into the main screens, so always yes. */
export function useConvexAuth() {
  return SIGNED_IN;
}

/** Stands in for the client the real app holds. Every call answers from the fixtures. */
export class ConvexReactClient {
  readonly logger = { log() {}, warn() {}, error() {} };

  async query(ref: FunctionReference<"query">, args?: Any): Promise<Any> {
    return read(ref, args);
  }

  async mutation(ref: FunctionReference<"mutation">, args?: Any): Promise<Any> {
    return runAny(getFunctionName(ref), (args ?? {}) as Record<string, unknown>);
  }

  async action(ref: FunctionReference<"action">, args?: Any): Promise<Any> {
    return runAny(getFunctionName(ref), (args ?? {}) as Record<string, unknown>);
  }

  connectionState() {
    return CONNECTED;
  }

  subscribeToConnectionState() {
    return () => undefined;
  }

  /** A query watched over time. The answer never changes on its own here, so the listener is kept and
   * never called; what the caller reads is always the current one. */
  watchQuery(ref: FunctionReference<"query">, args?: Any) {
    return {
      onUpdate: (listener: () => void) => subscribe(listener),
      localQueryResult: () => read(ref, args),
      journal: () => undefined,
    };
  }

  setAuth() {}

  clearAuth() {}

  async close() {}
}

const CLIENT = new ConvexReactClient();

export function useConvex(): ConvexReactClient {
  return CLIENT;
}

/** The providers the real app wraps the screens in. Here they only pass the screens through. */
export function ConvexProvider({ children }: { client?: unknown; storage?: unknown; children: ReactNode }) {
  return <>{children}</>;
}

export function ConvexProviderWithAuth({ children }: { client?: unknown; useAuth?: unknown; children: ReactNode }) {
  return <>{children}</>;
}
