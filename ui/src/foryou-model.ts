// The For you page's pure rules, kept apart from the page so they can be tested: how a sub-nav section is
// kept in the address bar, which audience packs have suggestions to show, and how the list is grouped under headings.

import { AGENT_NAME } from "./thread-panel-model";

/** The sub-nav sections: All, Quick ones, Routines, Level up <agent>, then one per audience pack. */
export type Section = "all" | "tasks" | "routines" | "level-up" | `pack:${string}`;

/** The section named by `?section=`; anything unknown is All. */
export function sectionFromSearch(search: string): Section {
  const raw = new URLSearchParams(search).get("section") ?? "";
  if (raw === "tasks" || raw === "routines" || raw === "level-up") return raw;
  if (/^pack:[a-z]{1,20}$/.test(raw)) return raw as Section;
  return "all";
}

/** The page heading for a tab: each tab says what it holds, and a pack tab names its pack. */
export function headingFor(section: Section, agent: string, packLabel: string | null): string {
  if (section === "tasks") return `Quick things ${agent} can take off your plate`;
  if (section === "routines") return `Routines ${agent} can run for you`;
  if (section === "level-up") return `Ways to get more from ${agent}`;
  if (section.startsWith("pack:") && packLabel) return `Suggestions for ${packLabel}, from ${agent}`;
  return `Task and routine suggestions for you, from ${agent}`;
}

/** The address with `?section=` set, or with it removed for All. */
export function searchFor(section: Section): string {
  return section === "all" ? "" : `?section=${encodeURIComponent(section)}`;
}

/** Audience packs that have at least one suggestion in the list, in the order the server gives them. */
export function packsWithData<R extends { id: string; label: string }>(
  roles: R[],
  list: { role: string | null }[],
): R[] {
  return roles.filter((r) => list.some((s) => s.role === r.id));
}

export interface Group<T> {
  key: string;
  title: string;
  items: T[];
}

/**
 * The words of a suggestion with the chosen name where the text says "AI employee" for the agent. The suggestions are written ahead of time
 * ("Name a few topics for AI employee to check in on", "From how you use AI employee"), so the name the owner picked is put in when they are shown,
 * and the headings, titles and reasons all use the same one. The default name changes nothing.
 */
export function asAgent(text: string, agent: string): string {
  return agent === AGENT_NAME ? text : text.replace(/\bPemble\b/g, () => agent);
}

/**
 * Suggestions are grouped under bold headings (measured): General, Level up
 * <agent>, Confirm what <agent> learned, Teach <agent> how you work, Connect <agent> to more, Keep
 * <agent> running well, then one group per audience pack. Split sorts each suggestion by what it is:
 * a pack's suggestions sit under the pack; a confirm, teach, connect or tune suggestion under its own
 * heading; a task or routine tagged "level" under Level up; the rest under General. Empty groups are
 * left out, and the order inside a group is kept, except that dated items (reminders) go soonest first. (Project groups and Group threads have no
 * counterpart in Split's suggestions, so they never show.)
 */
export function groupSuggestions<
  T extends { role: string | null; kind?: string; tags?: readonly string[]; dueAt?: number | null },
>(list: T[], roles: { id: string; label: string }[], agent = AGENT_NAME): Group<T>[] {
  const packOf = (s: T) => (s.role !== null && roles.some((r) => r.id === s.role) ? s.role : null);
  const heads: { key: string; title: string; has: (s: T) => boolean }[] = [
    {
      key: "general",
      title: "General",
      has: (s) =>
        !packOf(s) && (s.kind === undefined || s.kind === "task" || s.kind === "routine") && !s.tags?.includes("level"),
    },
    {
      key: "level",
      title: `Sharpen ${agent}`,
      has: (s) => !packOf(s) && (s.kind === "task" || s.kind === "routine") && Boolean(s.tags?.includes("level")),
    },
    { key: "confirm", title: `What ${agent} picked up`, has: (s) => !packOf(s) && s.kind === "confirm" },
    { key: "teach", title: `Show ${agent} how you work`, has: (s) => !packOf(s) && s.kind === "teach" },
    { key: "connect", title: `Hook up more tools`, has: (s) => !packOf(s) && s.kind === "connect" },
    { key: "tune", title: `Keep ${agent} tuned`, has: (s) => !packOf(s) && s.kind === "tune" },
  ];
  const groups: Group<T>[] = [];
  const placed = new Set<T>();
  for (const h of heads) {
    const items = list.filter((s) => !placed.has(s) && h.has(s));
    for (const s of items) placed.add(s);
    if (items.length) groups.push({ key: h.key, title: h.title, items });
  }
  for (const r of roles) {
    const items = list.filter((s) => !placed.has(s) && packOf(s) === r.id);
    for (const s of items) placed.add(s);
    if (items.length) groups.push({ key: `pack:${r.id}`, title: r.label, items });
  }
  // Anything of a kind this page doesn't know yet still shows, under General.
  const rest = list.filter((s) => !placed.has(s));
  if (rest.length) {
    const general = groups.find((g) => g.key === "general");
    if (general) general.items.push(...rest);
    else groups.unshift({ key: "general", title: "General", items: rest });
  }
  for (const g of groups) g.items = dueSoonestFirst(g.items);
  return groups;
}

/** Dated items (a reminder, say) soonest first. Undated items keep their places, so only the dated ones trade slots. */
function dueSoonestFirst<T extends { dueAt?: number | null }>(items: T[]): T[] {
  const dated = items.filter((s) => Number.isFinite(s.dueAt)).sort((a, b) => (a.dueAt as number) - (b.dueAt as number));
  let next = 0;
  return items.map((s) => (Number.isFinite(s.dueAt) ? (dated[next++] as T) : s));
}

/** The verb on a suggestion's one-tap action, as it is worded (the row's accessible name). */
export function actionVerb(kind: string): string {
  if (kind === "routine") return "Set up routine";
  if (kind === "task") return "Start";
  if (kind === "confirm") return "Confirm";
  if (kind === "teach") return "Teach it";
  if (kind === "connect") return "Connect";
  return "Open";
}
