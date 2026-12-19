import { useMutation, usePaginatedQuery, useQuery } from "../backend/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Section } from "../foryou-model";
import { api } from "./backend";

// The For you page's suggestions, live from the For you functions (convex/forYou.ts, docs/specs/for-you.md section 2).
// Dismissed, acted-on and snoozed items leave the query by themselves; `hide` takes a row out at once, so it can fade
// before the server answers.

export type Kind = "task" | "routine" | "confirm" | "teach" | "connect" | "tune";

export interface Suggestion {
  id: string;
  kind: Kind;
  title: string;
  reason: string;
  action: string;
  tags: ("quick" | "routine" | "level" | "team-routine")[];
  role: string | null;
  /** When a reminder is due (ms), so dated items can be shown soonest first; null for the rest. */
  dueAt: number | null;
  /** True for the visit it first showed up in: the "New" badge stays until the next one. */
  new: boolean;
}

/** Where a one-tap result goes next. */
export type Next =
  | { type: "thread"; threadId: string; prefill?: string }
  | { type: "settings"; section: "connected-accounts" | "general" }
  | { type: "none" };

const PAGE = 30;

/** "sales-ops" reads as "Sales ops": the audience packs are named by their role. */
export function roleLabel(role: string): string {
  const words = role.replace(/[-_]+/g, " ").trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

export function useForYou(section: Section, onlyNew: boolean) {
  const mine = usePaginatedQuery(api.forYou.list, { section }, { initialNumItems: PAGE });
  // The sub-nav offers only the sections that have something in them, so it always looks at the whole list.
  const all = usePaginatedQuery(api.forYou.list, { section: "all" }, { initialNumItems: PAGE });
  const summary = useQuery(api.forYou.summary, {});
  const seenSent = useRef(new Set<string>());
  const fresh = useRef(new Set<string>());
  const [hidden, setHidden] = useState<ReadonlySet<string>>(new Set());
  const markSeen = useMutation(api.forYou.seen);

  const suggestion = useCallback((item: NonNullable<typeof mine.results>[number]): Suggestion => {
    if (item.isNew) fresh.current.add(item.id);
    return {
      id: item.id,
      kind: item.kind,
      title: item.title,
      reason: item.reason,
      action: item.action,
      tags: item.tags.filter((t: any): t is "quick" | "routine" | "level" | "team-routine" => t !== "persona"),
      role: item.role,
      dueAt: item.dueAt,
      new: fresh.current.has(item.id),
    };
  }, []);

  // A row put away leaves the results by itself; forget it then, so one that comes back later (snoozed, undone) shows again.
  useEffect(() => {
    if (hidden.size === 0 || mine.status === "LoadingFirstPage") return;
    const present = new Set(mine.results.map((r) => String(r.id)));
    const still = [...hidden].filter((id) => present.has(id));
    if (still.length < hidden.size && mine.status === "Exhausted") setHidden(new Set(still));
  }, [hidden, mine.results, mine.status]);

  const list = useMemo(() => {
    if (mine.status === "LoadingFirstPage") return null;
    const rows = mine.results.filter((r) => !hidden.has(r.id)).map(suggestion);
    return onlyNew ? rows.filter((s) => s.new) : rows;
  }, [mine.results, mine.status, hidden, onlyNew, suggestion]);

  const everything = useMemo(
    () => all.results.filter((r) => !hidden.has(r.id)).map(suggestion),
    [all.results, hidden, suggestion],
  );

  // Seen once shown. The badge keeps showing for this visit, because `fresh` remembers it.
  useEffect(() => {
    const toSee = (list ?? []).filter((s) => s.new && !seenSent.current.has(s.id)).map((s) => s.id);
    if (toSee.length === 0) return;
    const ids = toSee.slice(0, 50);
    for (const id of ids) seenSent.current.add(id);
    void markSeen({ ids }).catch(() => {
      for (const id of ids) seenSent.current.delete(id);
    });
  }, [list, markSeen]);

  // The list is short (a few dozen items): the rest of each list is read straight away, so a section never shows as empty
  // while its rows are on a later page (the level-up section is filtered after paging).
  useEffect(() => {
    if (mine.status === "CanLoadMore") mine.loadMore(PAGE);
  }, [mine.status, mine.loadMore]);
  useEffect(() => {
    if (all.status === "CanLoadMore") all.loadMore(PAGE);
  }, [all.status, all.loadMore]);

  const roles = useMemo(
    () =>
      (summary?.groups ?? [])
        .filter((g: any): g is { role: string; count: number } => g.role !== null)
        .map((g: any) => ({ id: g.role, label: roleLabel(g.role) })),
    [summary],
  );

  return {
    list,
    everything,
    roles,
    /** True once every page of this section has come in. */
    complete: mine.status === "Exhausted",
    hide: (ids: string[]) => setHidden((h) => new Set([...h, ...ids])),
    /** Puts rows back after a change did not go through. */
    unhide: (ids: string[]) => setHidden((h) => new Set([...h].filter((id) => !ids.includes(id)))),
  };
}

export function useForYouActions() {
  const dismiss = useMutation(api.forYou.dismiss);
  const undoDismiss = useMutation(api.forYou.undoDismiss);
  const snooze = useMutation(api.forYou.snooze);
  const act = useMutation(api.forYou.act);
  return {
    dismiss: (id: string) => dismiss({ id }),
    undoDismiss: (id: string) => undoDismiss({ id }),
    snooze: (id: string, hours: number) => snooze({ id, hours }),
    /** Starts the item's action; says where to go next. */
    act: async (id: string): Promise<Next> => {
      const r = await act({ id });
      if (r.type === "chat" || r.type === "routine")
        return {
          type: "thread",
          threadId: String(r.threadId),
          ...("prefill" in r && r.prefill ? { prefill: String(r.prefill) } : {}),
        };
      if (r.type === "open") {
        return { type: "settings", section: r.route === "connections" ? "connected-accounts" : "general" };
      }
      return { type: "none" };
    },
  };
}

/** The Routines page's Suggested list (row 11.67): the For you feed's routine suggestions, nothing else. A row put away leaves at once. */
export function useSuggestedRoutines() {
  const mine = usePaginatedQuery(api.forYou.list, { section: "routines" }, { initialNumItems: PAGE });
  const [hidden, setHidden] = useState<ReadonlySet<string>>(new Set());
  useEffect(() => {
    if (mine.status === "CanLoadMore") mine.loadMore(PAGE);
  }, [mine.status, mine.loadMore]);
  const list = useMemo(
    () =>
      mine.status === "LoadingFirstPage"
        ? null
        : mine.results
            .filter((r) => r.kind === "routine" && !hidden.has(r.id))
            .map((r) => ({ id: String(r.id), title: r.title, reason: r.reason })),
    [mine.results, mine.status, hidden],
  );
  return {
    list,
    hide: (id: string) => setHidden((h) => new Set([...h, id])),
    unhide: (id: string) => setHidden((h) => new Set([...h].filter((x) => x !== id))),
  };
}
