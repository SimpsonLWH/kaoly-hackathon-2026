import type { SearchHit } from "../shared/searchTypes";
import { contentApi } from "../content-api";
import type { LibraryKind, SearchResults, SearchScope } from "../content-types";
import { EXTRA_SETTINGS, extrasHidden } from "../features";
import { rowPath } from "../library";
import { track } from "./analytics";
import { api, convexClient } from "./backend";
import { cached } from "./session-caches";

// Search everywhere: your thread titles and the words in your finished messages (convex/search.ts `all`), your Your story pages and
// notes (convex/searchContent.ts `pagesAndContent`), and people, files, routines and Settings pages by name. The answer is turned into
// the groups the search window draws.

const EMPTY: SearchResults = {
  threads: [],
  items: [],
  people: [],
  pages: [],
  notes: [],
  routines: [],
  settings: [],
  actions: [],
};
// One page of 20 message hits (and up to 8 thread titles): the first answers are the best ones, and nobody scrolls a palette.
const PAGE = 20;

/** The search window's groups for the hits: one row per thread, by its title, with a snippet of the words that matched when a message did. */
export function resultsFor(hits: readonly SearchHit[]): SearchResults {
  const rows = new Map<string, SearchResults["threads"][number]>();
  for (const h of hits) {
    const id = String(h.threadId);
    const seen = rows.get(id);
    if (!seen) {
      rows.set(id, { key: `thread-${id}`, id, title: h.threadTitle, snippet: h.snippet, archived: h.archived });
    } else if (!seen.snippet && h.snippet) {
      // The title hit came first and the message hit carries the words: keep the row, take the snippet.
      seen.snippet = h.snippet;
    }
  }
  return { ...EMPTY, threads: [...rows.values()] };
}

// One event per distinct query, and none for a one-letter or empty query or one that found nothing: the palette searches on every typing
// pause, and the per-minute cap is shared with every other event.
let lastCounted = "";
function searchCounted(text: string, hits: readonly SearchHit[]) {
  const query = text.trim().toLowerCase();
  if (query.length < 2 || hits.length === 0 || query === lastCounted) return;
  lastCounted = query;
  track("search_used", { kind: hits.some((h) => h.kind === "message") ? "messages" : "threads", results: hits.length });
}

/** Lower case, accents folded, marks as spaces: what a name is compared by. */
function fold(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{M}+/gu, "")
    .toLowerCase()
    .replace(/['’`]/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}
export const matches = (name: string, query: string) => {
  const n = fold(name);
  return fold(query)
    .split(" ")
    .filter(Boolean)
    .every((w) => n.includes(w));
};

// The Settings pages the Settings tab finds by name.
export const SETTINGS_PAGES: { title: string; section: string }[] = [
  { title: "General", section: "general" },
  { title: "Notifications", section: "notifications" },
  { title: "Connected accounts", section: "connected-accounts" },
  { title: "Email", section: "email" },
  { title: "Privacy", section: "privacy" },
  { title: "Trusted contacts", section: "trusted-contacts" },
  { title: "Scheduling", section: "scheduling" },
  { title: "Credentials", section: "credentials" },
  { title: "Plan", section: "plan" },
  { title: "Appearance", section: "appearance" },
  { title: "Permissions", section: "permissions" },
];

// The people and routine lists do not depend on what is typed, so they are read once and reused for half a minute.
const allPeople = cached(() => contentApi.people().then((r) => r.people));
const allRoutines = cached(async () =>
  (
    (await convexClient().query(api.routines.list, { paginationOpts: { numItems: 100, cursor: null } })) as {
      page: { _id: string; name: string }[];
    }
  ).page.filter((r) => typeof r.name === "string"),
);

const wants = (scope: SearchScope, group: SearchScope) => scope === "all" || scope === group;

/** One group that may fail without taking the others down. */
async function quietly<T>(run: () => Promise<T>, fallback: T): Promise<T> {
  try {
    return await run();
  } catch {
    return fallback;
  }
}

export async function searchEverywhere(text: string, scope: SearchScope): Promise<SearchResults> {
  // A failing thread search leaves the other groups; with the Threads tab alone it is the whole answer, so it fails loudly.
  const threadSearch = () =>
    convexClient().query(api.search.all, { query: text, paginationOpts: { numItems: PAGE, cursor: null } });
  let threadsFailed = false;
  const threads = !wants(scope, "threads")
    ? null
    : scope === "all"
      ? threadSearch().catch(() => {
          threadsFailed = true;
          return null;
        })
      : threadSearch();
  // Your story and notes: with the Pages or Content tab alone this is the whole answer, so it fails loudly; on All it may fail alone.
  const storedQuery = () => convexClient().query(api.searchContent.pagesAndContent, { query: text });
  const storedSearch = () => (scope === "all" ? quietly(storedQuery, { pages: [], content: [] }) : storedQuery());
  const stored = wants(scope, "pages") || wants(scope, "content");
  const [found, people, library, routines, wiki] = await Promise.all([
    threads,
    wants(scope, "people") ? quietly(allPeople, []) : [],
    wants(scope, "content") ? quietly(() => contentApi.library({ q: text }).then((r) => r.rows), []) : [],
    wants(scope, "routines") ? quietly(allRoutines, []) : [],
    stored ? storedSearch() : { pages: [], content: [] },
  ]);
  const hits = found ? (found.page as SearchHit[]) : [];
  if (found) searchCounted(text, hits);
  const answer: SearchResults = {
    ...resultsFor(hits),
    people: people
      .filter((p) => matches(p.name, text))
      .slice(0, 8)
      .map((p) => ({ name: p.name, slug: p.slug, detail: p.description || p.email || undefined })),
    pages: wants(scope, "pages") ? wiki.pages.map((p: any) => ({ slug: p.slug, title: p.title, snippet: p.snippet })) : [],
    notes: wants(scope, "content") ? wiki.content.map((n: any) => ({ id: String(n.claimId), snippet: n.snippet })) : [],
    items: library
      .filter((r) => rowPath(r))
      .slice(0, 8)
      .map((r) => ({ id: r.id, kind: r.kind, title: r.title, snippet: "", threadId: r.threadId })),
    routines: routines
      .filter((r) => matches(r.name, text))
      .slice(0, 8)
      .map((r) => ({ id: r._id, name: r.name })),
    // Reminders come from the live watch below, so one cancelled elsewhere or gone off leaves the list.
    actions: [],
    settings: wants(scope, "settings")
      ? SETTINGS_PAGES.filter((x) => matches(x.title, text) && !(extrasHidden() && EXTRA_SETTINGS.has(x.section))).map(
          (x) => ({ title: x.title }),
        )
      : [],
  };
  // The thread search failed and nothing else matched: say it failed, not that nothing matches.
  if (threadsFailed && Object.values(answer).every((g) => g.length === 0)) throw new Error("search failed");
  return answer;
}

export type ReminderRow = { id: string; title: string; dueAt: number };

/** The reminders that match, kept live: a change from another window is pushed, and a reminder drops out the moment it goes off. */
export function watchReminders(text: string, scope: SearchScope, onChange: (rows: ReminderRow[]) => void): () => void {
  if (!wants(scope, "actions") || !text.trim()) {
    onChange([]);
    return () => {};
  }
  let timer: ReturnType<typeof setTimeout> | undefined;
  let last: ReminderRow[] = [];
  const show = () => {
    clearTimeout(timer);
    const now = Date.now();
    const rows = last.filter((r) => r.dueAt > now);
    onChange(rows);
    const next = rows.reduce((least, r) => Math.min(least, r.dueAt), Number.POSITIVE_INFINITY);
    if (Number.isFinite(next)) timer = setTimeout(show, Math.min(next - now + 50, 2 ** 31 - 1));
  };
  // A watch that cannot start leaves the other groups as they are.
  let watch: ReturnType<ReturnType<typeof convexClient>["watchQuery"]>;
  try {
    watch = convexClient().watchQuery(api.searchContent.reminders, { query: text });
  } catch {
    onChange([]);
    return () => {};
  }
  const read = () => {
    try {
      last = ((watch.localQueryResult() ?? []) as { id: string; text: string; dueAt: number; label: string }[]).map(
        (r) => ({
          id: String(r.id),
          title: `Reminder: ${r.text} (${r.label})`,
          dueAt: r.dueAt,
        }),
      );
    } catch {
      last = [];
    }
    show();
  };
  const off = watch.onUpdate(read);
  read();
  return () => {
    off();
    clearTimeout(timer);
  };
}

/** The recent things shown before anything is typed: your newest threads and files, up to 20 of each, with when each last changed. */
export async function recentThings(): Promise<{
  threads: { id: string; title: string; at: number }[];
  files: { id: string; kind: LibraryKind; title: string; threadId?: string; at: number }[];
}> {
  const [threads, files] = await Promise.all([
    quietly(async () => {
      const rows = (await convexClient().query(api.threads.list, {})) as unknown;
      return Array.isArray(rows)
        ? (rows as { _id: string; title: string; updatedAt?: number; _creationTime?: number }[])
            .slice(0, RECENTS)
            .map((t) => ({ id: String(t._id), title: t.title, at: t.updatedAt ?? t._creationTime ?? 0 }))
        : [];
    }, []),
    quietly(() => contentApi.library().then((r) => r.suggested.slice(0, RECENTS)), []),
  ]);
  return {
    threads,
    files: files
      .filter((f) => rowPath(f))
      .map((f) => ({ id: f.id, kind: f.kind, title: f.title, threadId: f.threadId, at: f.at ?? 0 })),
  };
}

/** How many recent things the search shows before anything is typed, threads and files together (the reference's 20). */
export const RECENTS = 20;

/** Threads and files in one list, the newest first, at most RECENTS. */
export function mergeRecents<T extends { at: number }, F extends { at: number }>(
  threads: T[],
  files: F[],
): ({ thread: T } | { file: F })[] {
  const all = [
    ...threads.map((t) => ({ at: t.at, item: { thread: t } as { thread: T } | { file: F } })),
    ...files.map((f) => ({ at: f.at, item: { file: f } as { thread: T } | { file: F } })),
  ];
  return all
    .sort((a, b) => b.at - a.at)
    .slice(0, RECENTS)
    .map((x) => x.item);
}
