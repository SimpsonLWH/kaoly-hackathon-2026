// The Integrations tab's cards (convex/integrations.ts catalog), grouped under the reference's headings.
// The Mac and iPhone apps, "Add a tool server" and "More apps" are not app cards on this page: the apps are reached from
// More > Install Apps, and the other two have nothing behind them yet (named in the proof).

export type CatalogItem = {
  slug: string;
  name: string;
  kind: string;
  status: "available" | "soon";
  category: string;
  blurb: string;
  accounts: number;
  connected: boolean;
};

export type CatalogFilter = "all" | "connected";

const OFF_PAGE_KINDS = new Set(["external", "featured_mcp", "pipedream"]);

export const CATEGORY_ORDER = [
  "Productivity",
  "Communication",
  "Sales & Marketing",
  "Customer Support",
  "Finance",
  "People & Hiring",
  "Engineering & Data",
];

/** The cards this page lists: only apps that really connect today (or are connected). A card that would do nothing when pressed is
 * left off, by the exact-screen-set rule; the proof names them. */
export function pageCards(items: readonly CatalogItem[]): CatalogItem[] {
  return items.filter((i) => !OFF_PAGE_KINDS.has(i.kind) && (i.status === "available" || i.connected));
}

/** The chip counts: every card, and the connected ones. */
export function counts(items: readonly CatalogItem[]): Record<CatalogFilter, number> {
  const cards = pageCards(items);
  return { all: cards.length, connected: cards.filter((c) => c.connected).length };
}

/** The sections to show for a filter and a search: headings in the reference's order, cards by name, empty sections left out. */
export function sections(
  items: readonly CatalogItem[],
  filter: CatalogFilter,
  query: string,
): { category: string; cards: CatalogItem[] }[] {
  const q = query.trim().toLowerCase();
  const cards = pageCards(items)
    .filter((c) => filter === "all" || c.connected)
    .filter((c) => !q || c.name.toLowerCase().includes(q) || c.blurb.toLowerCase().includes(q))
    .sort((a, b) => a.name.localeCompare(b.name));
  const known = CATEGORY_ORDER.map((category) => ({ category, cards: cards.filter((c) => c.category === category) }));
  const other = cards.filter((c) => !CATEGORY_ORDER.includes(c.category));
  return [...known, ...(other.length ? [{ category: "Other", cards: other }] : [])].filter((s) => s.cards.length > 0);
}

/** What pressing a card does: Google opens Connected accounts, Text messages opens the ways to reach your Pemble. */
export function cardAction(item: CatalogItem): "google" | "reach" | null {
  if (item.status !== "available") return null;
  if (item.slug === "google") return "google";
  if (item.slug === "text") return "reach";
  return null;
}
