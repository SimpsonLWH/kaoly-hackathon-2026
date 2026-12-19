import type { Colour, WikiPageSummary, WikiUpdate } from "./types";

// Pure helpers for the agent screens: how the wiki's pages are grouped and named, and what the
// owner sees for a sign-off, a memory or a change.

// The order the standard pages are listed in. Anything else sorts after them, by title.
const ORDER = [
  "overview",
  "branches",
  "departments",
  "data-sources",
  "memos",
  "interviews",
  "topics",
  "contradictions",
  "ai-employees",
  "goals",
  "projects",
  "profile",
  "profile/activities-and-contacts",
  "profile/background",
  "profile/communication-style",
  "profile/preferences",
  "notes",
];

export interface PageGroups {
  main: WikiPageSummary[];
  profile: WikiPageSummary[];
  people: WikiPageSummary[];
  // Projects, listed under the Projects page.
  projects: WikiPageSummary[];
}

export function pageGroups(pages: WikiPageSummary[]): PageGroups {
  const rank = (slug: string) => {
    const i = ORDER.indexOf(slug);
    return i === -1 ? ORDER.length : i;
  };
  const byOrder = (a: WikiPageSummary, b: WikiPageSummary) =>
    rank(a.slug) - rank(b.slug) || a.title.localeCompare(b.title);
  const sorted = [...pages].sort(byOrder);
  return {
    // Notes and People are listed by the frame itself, so they are left out of the main pages.
    main: sorted.filter(
      (p) =>
        !p.slug.startsWith("people/") &&
        !p.slug.startsWith("projects/") &&
        p.parent === null &&
        p.slug !== "profile" &&
        p.slug !== "notes",
    ),
    profile: sorted.filter((p) => p.parent === "profile" || p.slug === "profile"),
    people: sorted
      .filter((p) => p.slug.startsWith("people/") || p.parent === "people")
      .sort((a, b) => a.title.localeCompare(b.title)),
    projects: sorted.filter((p) => p.slug.startsWith("projects/")).sort((a, b) => a.title.localeCompare(b.title)),
  };
}

// The name a person would see in a sign-off: {agent} and {owner} filled, with "your" when the
// owner's name isn't set yet (as the server does).
export function signOffPreview(template: string, agent: string, owner: string): string {
  return template.replaceAll("{agent}", agent).replaceAll("{owner}", owner.trim() || "your");
}

// Mirrors the server's rule for a name the agent can be called.
export const NAME_PATTERN = /^[A-Za-z][A-Za-z0-9 '-]{0,23}$/;
export const isValidName = (name: string): boolean => NAME_PATTERN.test(name.trim());

export const COLOURS: Colour[] = ["teal", "indigo", "amber", "rose", "green", "slate"];

export function initialsOf(name: string): string {
  const letters = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0] ?? "");
  return letters.join("").toUpperCase() || "A";
}

export function memoryScopeLabel(scope: string): string {
  return scope === "global" ? "Every task" : "One routine";
}

// "Overview / About", or just the page when the change was to the whole page.
export function changeTitle(update: Pick<WikiUpdate, "pageTitle" | "section">): string {
  return update.section ? `${update.pageTitle} / ${update.section}` : update.pageTitle;
}

export function wikiPagePath(slug: string): string {
  return slug ? `/wiki/${slug}` : "/wiki";
}

// The date a change happened, in the owner's own locale, for the Latest changes list.
export function updateDay(at: number, locale = "en-GB"): string {
  return new Date(at).toLocaleDateString(locale, { day: "numeric", month: "short", year: "numeric" });
}
