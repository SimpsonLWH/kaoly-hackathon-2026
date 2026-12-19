import type { WikiSource, WikiUpdate } from "./types";
import { titleFromSlug } from "./wiki-team-model";

// The Latest changes box shows this many, and "Show more" opens up to the second cap.
export const RECENT_PREVIEW = 2;
export const RECENT_MORE = 10;

/** The updates the Overview box shows: the newest two, or up to ten once "Show more" is on. */
export function recentShown(updates: WikiUpdate[], more: boolean): WikiUpdate[] {
  return updates.slice(0, more ? RECENT_MORE : RECENT_PREVIEW);
}

/** "Last edited Oct 25, 5:47 PM" (the viewer's date order): the last edit's time, as it is written under the infobox. */
export function editedLabel(at: number, locale?: string): string {
  return `Last edited ${new Date(at).toLocaleString(locale, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}`;
}

/** A page's name in the side menu: the Profile pages lose the repeated word, and Catch all reads as Everything else. */
export function navLabel(title: string): string {
  if (title === "Catch all") return "Everything else";
  const rest = title.replace(/^Profile\s+(?=\S)/, "");
  return rest ? rest.charAt(0).toUpperCase() + rest.slice(1) : title;
}

// The colours a person's initials sit on in the sub-nav: one per person, always the same.
const MARK_COLOURS = ["#6f5bd6", "#2f8f6b", "#b5762a", "#b04f7d", "#2c7fb8", "#7d7a2e"];

/** A person's coloured initial in the sub-nav: the first letter of their name, on a colour from their name. */
export function personMark(name: string): { letter: string; colour: string } {
  const letter = (name.trim()[0] ?? "?").toUpperCase();
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return { letter, colour: MARK_COLOURS[h % MARK_COLOURS.length] as string };
}

// The wiki's two inline marks, turned into Markdown links the page can draw. The writer puts
// [[slug]] where a page links to another page, and [n] where a sentence cites its source n.
// Page links become `wiki:<slug>` links (in-app navigation); citations become `cite:<n>` links.

const PAGE_LINK = /\[\[([a-z0-9/-]{1,70})\]\]/g;
const CITATION = /\[(\d{1,3})\](?!\()/g;

/** The Markdown the wiki draws for a section's text: links to pages and citation marks. */
export function wikiMarkup(
  text: string,
  titles: ReadonlyMap<string, string>,
  sourceCount: number,
  current?: string,
): string {
  return nameLinks(
    text.replace(
      PAGE_LINK,
      (_whole, slug: string) => `[${linkText(titles.get(slug) ?? titleFromSlug(slug))}](wiki:${slug})`,
    ),
    titles,
    current,
  ).replace(CITATION, (whole, n: string) => (Number(n) >= 1 && Number(n) <= sourceCount ? `[${n}](cite:${n})` : whole));
}

const MARKDOWN_LINK = /(```[\s\S]*?```|~~~[\s\S]*?~~~|`[^`\n]*`|<[^>\n]*>|\[[^\]]*\]\([^)]*\))/;
const escapeRe = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** A person's or project's name written plainly in a section links to their page, once per name. Names already
 * inside a link are left alone, and only pages that exist (people/ and projects/) are linked. */
function nameLinks(text: string, titles: ReadonlyMap<string, string>, current?: string): string {
  const names = [...titles]
    .filter(([slug, title]) => slug !== current && /^(people|projects)\//.test(slug) && title.trim().length >= 3)
    .sort((a, b) => b[1].length - a[1].length);
  let parts = text.split(MARKDOWN_LINK);
  for (const [slug, title] of names) {
    if (parts.some((p) => p.includes(`](wiki:${slug})`))) continue;
    const re = new RegExp(`(?<![\\w[])${escapeRe(title.trim())}(?![\\w\\]])`);
    const at = parts.findIndex((p, i) => i % 2 === 0 && re.test(p));
    if (at < 0) continue;
    parts = parts.map((p, i) => (i === at ? p.replace(re, `[${linkText(title.trim())}](wiki:${slug})`) : p));
    // Keep the new link out of later name matches.
    parts = parts.flatMap((p, i) => (i === at ? p.split(MARKDOWN_LINK) : [p]));
  }
  return parts.join("");
}

// A link's text can't carry Markdown brackets of its own.
const linkText = (title: string): string => title.replace(/[[\]]/g, "");

/** The slug a `wiki:` link points at, or null when the link isn't one. */
export function wikiSlugOf(href: string | undefined): string | null {
  return href?.startsWith("wiki:") ? href.slice("wiki:".length) : null;
}

/** The citation number a `cite:` link points at (1-based), or null. */
export function citationOf(href: string | undefined): number | null {
  if (!href?.startsWith("cite:")) return null;
  const n = Number(href.slice("cite:".length));
  return Number.isInteger(n) && n >= 1 ? n : null;
}

/** The three lines the hover card shows for a source: what kind, the subject, and sender and date.
 * Never a body. */
export function sourceCard(source: WikiSource): { kind: string; subject: string; meta: string } {
  const kind = source.kind === "file" ? "Source used" : source.kind === "calendar" ? "Calendar event used" : "Email used";
  const subject = source.subject || source.label;
  const meta = [source.sender, source.date ? dateLine(source.date) : ""].filter(Boolean).join(" · ");
  return { kind, subject, meta };
}

// 2026-10-02 -> "Oct 2" ("2 Oct" in a UK browser): the viewer's own date order.
function dateLine(iso: string): string {
  const d = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric", timeZone: "UTC" });
}
