import { useMutation, useQuery } from "../backend/react";
import { makeFunctionReference } from "../backend/server";
import { ConvexError } from "../backend/values";
import { useMemo } from "react";
import type { WikiPage, WikiPageSummary, WikiSource, WikiUpdate } from "../types";
import type { RawEdit } from "../wiki-raw-edit";
import { titleFromSlug } from "../wiki-team-model";
import { api, convexClient } from "./backend";

// Your story (convex/memoryWiki.ts), live: the page list, one page, and the latest changes. The screens keep the shapes they were drawn
// with, so each answer is turned into them here. The pages are written by the nightly pass and by asking in chat; the one write here is the
// owner's raw edit (saveWikiPage).

type Kind =
  | "overview"
  | "profile"
  | "profile_section"
  | "goals"
  | "projects"
  | "notes"
  | "people"
  | "person"
  | "catch_all";
type PageRow = { slug: string; kind: Kind; title: string; version: number; updatedAt: number };
type BlockRow = {
  id: string;
  version: number;
  state: "text" | "removed";
  text: string;
  ownerEdited: boolean;
  hasSources: boolean;
  cited?: string;
  sources?: CitedSource[];
};
type CitedSource = { n: number; kind: "mail" | "calendar"; snippet: string; subject?: string; date: number };
type PageView = PageRow & { blocks: BlockRow[]; next: number | null; linksOut: string[]; linksHere: string[] };
type ChangeRow = { at: number; cause: string; summary: string | null; pagesTouched: string[]; pagesReviewed: string[] };

const pageRef = makeFunctionReference<"query", { slug: string; after?: number }, PageView | null>("memoryWiki:page");

/** A page's place in the tree: profile sections sit under Profile, person pages under People. */
const parentOf = (kind: Kind): string | null =>
  kind === "profile_section" ? "profile" : kind === "person" ? "people" : null;

/** The pages, for the page tree. Null while loading. */
export function useWikiPages(): { pages: WikiPageSummary[] | null; problem: string | null } {
  const rows = useQuery(api.memoryWiki.pages, {}) as PageRow[] | undefined;
  return useMemo(
    () => ({
      pages: rows
        ? rows.map((r) => ({
            slug: r.slug,
            title: r.title,
            summary: "",
            parent: parentOf(r.kind),
            updatedAt: r.updatedAt,
          }))
        : null,
      problem: null,
    }),
    [rows],
  );
}

const SKIP = "skip" as const;
// A page is read 50 blocks at a time; this reads up to four of those, one after the other.
const PAGES_READ = 4;

/** One page. `page` is undefined while loading and null when there is no such page. */
export function useWikiPage(slug: string): { page: WikiPage | null | undefined; problem: null } {
  const first = useQuery(pageRef, { slug });
  const second = useQuery(pageRef, first?.next != null ? { slug, after: first.next } : SKIP);
  const third = useQuery(pageRef, second?.next != null ? { slug, after: second.next } : SKIP);
  const fourth = useQuery(pageRef, third?.next != null ? { slug, after: third.next } : SKIP);
  const views = [first, second, third, fourth].slice(0, PAGES_READ);
  return useMemo(() => {
    const view = views[0];
    if (view === undefined || view === null) return { page: view, problem: null };
    // A later part still loading leaves the page as read so far.
    const blocks = views.flatMap((v) => v?.blocks ?? []);
    // The page's sentences read as one section: a block is a paragraph. Each block numbers its sources from 1, so the
    // page numbers them again in reading order, and a mark with no live source is dropped.
    const shown = blocks.filter((b) => b.state === "text");
    const { text, sources } = citedPage(blocks);
    const last = views.filter((v) => v != null).at(-1);
    // Raw editing needs every block of the page, so a long page still loading offers none yet.
    const raw = last?.next === null ? shown.map((b) => ({ id: b.id, version: b.version, text: b.text })) : undefined;
    return {
      page: {
        slug: view.slug,
        title: view.title,
        summary: "",
        parent: parentOf(view.kind),
        updatedAt: view.updatedAt,
        facts: [],
        sections: [{ id: "body", heading: "", markdown: text, sources, manual: blocks.some((b) => b.ownerEdited) }],
        linksOut: view.linksOut,
        linksHere: view.linksHere,
        ...(raw ? { raw } : {}),
      },
      problem: null,
    };
  }, [first, second, third, fourth]);
}

/** The owner's raw edit of a page: the blocks they changed, each with the version it was showing (convex/wikiSave.ts). */
export async function saveWikiPage(slug: string, edits: RawEdit[]): Promise<void> {
  try {
    await convexClient().mutation(api.wikiSave.save, { slug, edits });
  } catch (err) {
    const code = err instanceof ConvexError ? (err.data as { code?: string } | string | null) : null;
    if (typeof code === "object" && code?.code === "size")
      throw new ConvexError("That is too many changes to save at once.");
    if (typeof code === "object" && code?.code === "long")
      throw new ConvexError("One of the paragraphs is too long. Shorten it and save again.");
    if (typeof code === "object" && (code?.code === "gone" || code?.code === "stale"))
      throw new ConvexError("This page changed while you were editing. Open it again and make your change once more.");
    throw err;
  }
}

const MARK = /\s?\[(\d{1,3})\](?!\()/g;

function citedPage(blocks: BlockRow[]): { text: string; sources: WikiSource[] } {
  const sources: WikiSource[] = [];
  const parts = blocks.map((b) => {
    // An emptied block stays on the page as "Removed" until it is rewritten.
    if (b.state === "removed") return "_Removed_";
    if (b.cited === undefined || !b.sources) return b.text;
    const own = new Map(b.sources.map((s) => [s.n, s] as const));
    const renumbered = new Map<number, number>();
    return b.cited.replace(MARK, (_whole, n: string) => {
      const source = own.get(Number(n));
      if (!source) return "";
      let page = renumbered.get(source.n);
      if (page === undefined) {
        sources.push(sourceOf(source));
        page = sources.length;
        renumbered.set(source.n, page);
      }
      return `[${page}]`;
    });
  });
  return { text: parts.join("\n\n"), sources };
}

function sourceOf(s: CitedSource): WikiSource {
  return {
    label: s.subject ?? "",
    ref: "",
    kind: s.kind,
    subject: s.snippet ? `\u201c${s.snippet}\u201d` : (s.subject ?? ""),
    sender: s.snippet ? s.subject : undefined,
    date: s.date > 0 ? new Date(s.date).toISOString().slice(0, 10) : undefined,
  };
}

export type ParkedItem = { id: string; kind: "recompute_page" | "reprocess"; count: number; attempts: number };

/** Work the memory jobs gave up on: listed in Notes, retried or dismissed by the owner. Null while loading. */
export function useParkedRetries(): {
  items: ParkedItem[] | null;
  retry: (id: string) => Promise<unknown>;
  dismiss: (id: string) => Promise<unknown>;
} {
  const items = useQuery(api.retryParked.mine, {});
  const retry = useMutation(api.retryParked.retry);
  const dismiss = useMutation(api.retryParked.dismiss);
  return {
    items: items === undefined ? null : (items as ParkedItem[]),
    retry: (id) => retry({ id }),
    dismiss: (id) => dismiss({ id }),
  };
}

/** Latest changes, newest first. Null while loading. */
export function useWikiUpdates(pages: readonly WikiPageSummary[] | null): WikiUpdate[] | null {
  const rows = useQuery(api.memoryWiki.changes, {}) as ChangeRow[] | undefined;
  return useMemo(() => {
    if (!rows) return null;
    const titles = new Map((pages ?? []).map((p) => [p.slug, p.title] as const));
    return rows.map((r, i) => {
      const slug = r.pagesTouched[0] ?? r.pagesReviewed[0] ?? "";
      return {
        id: `${r.at}-${i}`,
        at: r.at,
        page: slug,
        pageTitle: titles.get(slug) ?? (slug ? titleFromSlug(slug) : "Your story"),
        section: null,
        what: r.summary ?? "A summary here was removed.",
        why: "",
        source: r.cause,
      };
    });
  }, [rows, pages]);
}
