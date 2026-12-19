// Pure helpers for the Trusted contacts page (convex/trustedLists.ts): a list is a name, the people and domains on it, whether
// your AI employee may send to them without waiting for your Go ("skip") or only counts them as known, and which AI employees it is for.

export type ListMode = "skip" | "known";

export interface TrustedList {
  name: string;
  addresses: string[];
  domains: string[];
  agentKeys: string[];
  mode: ListMode;
  updatedAt?: number;
}

export const MODE_LABEL: Record<ListMode, string> = { skip: "Send without asking", known: "Only counted as known" };

export const MODE_DETAIL: Record<ListMode, string> = {
  skip: "Your AI employee sends to these people without waiting for your Go.",
  known: "Your AI employee still waits for your Go, and knows these people.",
};

/** What was typed, one entry per comma, space or line, with blanks dropped and repeats removed. */
export function entries(text: string): string[] {
  return [
    ...new Set(
      text
        .split(/[\s,;]+/)
        .map((e) => e.trim())
        .filter(Boolean),
    ),
  ];
}

/** The people (no @ at the start) and the domains (with it) from what was typed in one box. */
export function splitEntries(text: string): { addresses: string[]; domains: string[] } {
  const all = entries(text);
  return { addresses: all.filter((e) => !e.startsWith("@")), domains: all.filter((e) => e.startsWith("@")) };
}

/** The people and domains of a list as the one box shows them, one per line. */
export function entriesText(list: Pick<TrustedList, "addresses" | "domains">): string {
  return [...list.addresses, ...list.domains].join("\n");
}

const norm = (list: readonly string[]) => new Set(list.map((e) => e.trim().toLowerCase()));

/** The people and domains newly added to a list that sends without asking, or null when saving needs no confirm. A list that
 * sends without asking asks first when it is new, when it was not that before, when entries are added, or when your AI employee is
 * newly given the list (it then sends to everyone on it at once). */
export function newlyTrusted(
  before: TrustedList | null,
  next: Pick<TrustedList, "mode" | "addresses" | "domains" | "agentKeys">,
): string[] | null {
  if (next.mode !== "skip") return null;
  const had = before && before.mode === "skip" ? norm([...before.addresses, ...before.domains]) : new Set<string>();
  const added = [...next.addresses, ...next.domains].filter((e) => !had.has(e.trim().toLowerCase()));
  const gained = !before || before.mode !== "skip" || next.agentKeys.some((k) => !before.agentKeys.includes(k));
  return added.length > 0 || gained ? [...new Set(added)] : null;
}

/** Whether saving needs a confirm (see `newlyTrusted`). */
export function needsConfirm(
  before: TrustedList | null,
  next: Pick<TrustedList, "mode" | "addresses" | "domains" | "agentKeys">,
): boolean {
  return newlyTrusted(before, next) !== null;
}

/** The words for one entry in the confirm: a domain is everyone at it. */
export function entryWords(entry: string): string {
  return entry.startsWith("@") ? `everyone at ${entry}` : entry;
}

/** Whether a name is already taken by another list (names match whatever their case). */
export function nameTaken(lists: readonly TrustedList[], name: string): boolean {
  const n = name.trim().toLowerCase();
  return lists.some((l) => l.name.trim().toLowerCase() === n);
}

/** Whether the list the person is editing differs from the one saved (entries compare as lower-case sets, the way they are kept). */
export function changed(
  saved: TrustedList,
  draft: Pick<TrustedList, "mode" | "addresses" | "domains" | "agentKeys">,
): boolean {
  const same = (a: ReadonlySet<string>, b: ReadonlySet<string>) => a.size === b.size && [...a].every((x) => b.has(x));
  return (
    saved.mode !== draft.mode ||
    !same(norm([...saved.addresses, ...saved.domains]), norm([...draft.addresses, ...draft.domains])) ||
    !same(new Set(saved.agentKeys), new Set(draft.agentKeys))
  );
}

/** A group your AI employee found that you may want to trust (from convex/trustedLists.ts `suggestions`). */
export interface Suggestion {
  id: string;
  name: string;
  /** "your company", "you email them most" or "people at <company>". */
  reason: string;
  count: number;
  /** Up to three names or addresses from the group. */
  sample: string[];
}

/** "Everyone at northwind.com (your company, 200 people)". */
export function suggestionLine(s: Suggestion): string {
  return `${s.reason[0]?.toUpperCase()}${s.reason.slice(1)}, ${s.count} ${s.count === 1 ? "person" : "people"}`;
}

/** How many people a saved group holds, in words: addresses, and whole domains counted apart. */
export function listSize(l: Pick<TrustedList, "addresses" | "domains">): string {
  const people = l.addresses.length;
  const companies = l.domains.length;
  const parts = [
    people > 0 && `${people} ${people === 1 ? "person" : "people"}`,
    companies > 0 && `${companies === 1 ? "everyone at 1 company" : `everyone at ${companies} companies`}`,
  ].filter(Boolean);
  return parts.length ? parts.join(" and ") : "no one yet";
}

/** The first few entries for a confirm, with how many more there are. */
export function entrySample(all: readonly string[], max = 5): string {
  const shown = all.slice(0, max).map(entryWords).join(", ");
  return all.length > max ? `${shown} and ${all.length - max} more` : shown;
}

/** One person or company on a trusted group: one row of the table. */
export interface TrustedRow {
  key: string;
  /** A person's name from their address, or "Everyone at <company>". */
  name: string;
  /** The address, or "everyone at <company>". */
  contact: string;
  group: string;
  entry: string;
}

const cap = (w: string) => (w ? w[0]?.toUpperCase() + w.slice(1) : w);

/** A name from an address: priya.shah@acme.com reads as "Priya Shah". */
export function nameFromAddress(address: string): string {
  const local = address.split("@")[0] ?? address;
  // A handle with digits ("henryhjw5002") is not a name: the address says more than a guessed one.
  if (/\d/.test(local)) return address;
  return (
    local
      .split(/[._-]+/)
      .filter(Boolean)
      .map(cap)
      .join(" ") || address
  );
}

/** Every person and company on every group, one row each. */
export function trustedRows(lists: readonly TrustedList[], names: Record<string, string> = {}): TrustedRow[] {
  return lists.flatMap((l) =>
    [...l.addresses, ...l.domains].map((entry) => ({
      key: `${l.name}|${entry}`,
      name: entry.startsWith("@")
        ? `Everyone at ${entry.slice(1)}`
        : (names[entry.toLowerCase()] ?? nameFromAddress(entry)),
      contact: entry,
      group: l.name,
      entry,
    })),
  );
}

/** The rows that match what was typed (name, contact or group) and the chosen group ("" is all of them). */
export function filterRows(rows: readonly TrustedRow[], search: string, group: string): TrustedRow[] {
  const q = search.trim().toLowerCase();
  return rows.filter(
    (r) => (!group || r.group === group) && (!q || `${r.name} ${r.contact} ${r.group}`.toLowerCase().includes(q)),
  );
}

/** What was typed in the add box as a stored entry: an address stays, a company's domain gets its @; anything else is null. */
export function entryFromTyped(text: string): string | null {
  const t = text.trim().toLowerCase();
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(t)) return t;
  const domain = t.replace(/^@/, "");
  return /^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(domain) ? `@${domain}` : null;
}
