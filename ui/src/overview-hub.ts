import type { ProfileSection } from "./profile-model";
import type { WikiFact, WikiPageSummary } from "./types";

// The Overview page's hub parts (docs/specs/step-2-memory.md, section 6; Your story content): the side card's facts and the short
// list of pages under the paragraph. Pure; the page names and counts come from what the screen already has.

const HUB: ReadonlyArray<{ slug: string; label: string; line: string }> = [
  { slug: "profile", label: "Profile", line: "who you are, where you work and how to reach you" },
  { slug: "goals", label: "Goals", line: "what you are aiming for" },
  { slug: "projects", label: "Projects", line: "what you are working on now" },
  { slug: "people", label: "People", line: "the people who matter to you" },
  { slug: "notes", label: "Notes", line: "what your AI employee has been asked to keep" },
];

/** The pages the hub points to, only those that exist, each with a short line. */
export function hubLinks(pages: readonly WikiPageSummary[]): Array<{ slug: string; label: string; line: string }> {
  const have = new Set(pages.map((p) => p.slug));
  // Profile is a parent of its section pages, so it counts when any section does.
  const profile = pages.some((p) => p.slug === "profile" || p.parent === "profile");
  return HUB.filter((h) => (h.slug === "profile" ? profile : have.has(h.slug)));
}

function fieldValue(sections: readonly ProfileSection[] | undefined, key: string): string | undefined {
  for (const s of sections ?? []) {
    const f = s.fields.find((x) => x.key.toLowerCase() === key && x.value);
    if (f?.value) return f.value;
  }
  return undefined;
}

/** The side card: name, email, how many notes were saved, how many people pages there are. */
export function hubFacts(
  sections: readonly ProfileSection[] | undefined,
  pages: readonly WikiPageSummary[],
  notes: number | null,
): WikiFact[] {
  const facts: WikiFact[] = [];
  const name = fieldValue(sections, "name");
  if (name) facts.push({ key: "Name", value: name });
  const email = fieldValue(sections, "email addresses")
    ?.split(/[\n,;]/)[0]
    ?.trim();
  if (email) facts.push({ key: "Email", value: email });
  if (notes !== null) facts.push({ key: "Saved notes", value: String(notes) });
  const people = pages.filter((p) => p.slug.startsWith("people/")).length;
  facts.push({ key: "People pages", value: String(people) });
  return facts;
}
