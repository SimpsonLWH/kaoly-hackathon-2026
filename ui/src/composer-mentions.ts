import type { GlyphName } from "./glyphs";

// The composer's @ menu, as plain logic: which menu is open for the text, what it lists, and how a
// pick is written into the text. The menu has three groups: the people in the thread, the
// owner's routines, and the owner's agent. Each routine carries a tile colour and a
// glyph, chosen by what kind of routine it is, the same tile the Powers page shows.

export type RoutineIcon = "sun" | "search" | "checklist" | "inbox";

/** The four routine tiles: a 24px rounded square with a white 14px glyph. */
export const ROUTINE_TILE: Record<RoutineIcon, { colour: string; glyph: GlyphName }> = {
  sun: { colour: "rgb(247 194 29)", glyph: "sun" },
  search: { colour: "rgb(34 197 94)", glyph: "search" },
  checklist: { colour: "rgb(249 115 22)", glyph: "checklist" },
  inbox: { colour: "rgb(59 130 246)", glyph: "inbox" },
};

/** The tile a routine shows, by the kind of trigger it runs on. A routine with no trigger, or a
 * trigger Split has no tile for, gets the checklist tile. */
export function routineIcon(triggers: readonly { kind: string }[]): RoutineIcon {
  const kinds = triggers.map((t) => t.kind);
  if (kinds.some((k) => k === "schedule")) return "sun";
  if (kinds.some((k) => k.startsWith("calendar-"))) return "search";
  if (kinds.some((k) => k.startsWith("email-"))) return "inbox";
  return "checklist";
}

export interface MentionPerson {
  name: string;
}

export interface MentionRoutine {
  id: string;
  name: string;
  icon: RoutineIcon;
}

/** Another of the owner's threads, which a message can point at: the run reads it as background (convex/lib/mentions.ts). */
export interface MentionThread {
  id: string;
  title: string;
}

export interface MentionAgent {
  /** The agent's name, as the owner set it. */
  name: string;
  /** The owner's name, for "Akshat's agent". */
  owner: string;
  /** The mascot slug, for the avatar. */
  slug: string;
}

/** Someone from the people the owner knows (their memory), found by what is typed after the @. */
export interface KnownPerson {
  name: string | null;
  email: string;
  relationship: string | null;
}

export type MentionItem =
  | { kind: "person"; key: string; name: string }
  | { kind: "known"; key: string; name: string; email: string; relationship: string | null }
  | { kind: "routine"; key: string; name: string; icon: RoutineIcon }
  | { kind: "agent"; key: string; name: string; owner: string; slug: string }
  | { kind: "thread"; key: string; name: string; threadId: string };

/** Most threads the menu lists at once; the rest are one more letter away. */
const THREADS_SHOWN = 5;

export interface MentionGroup {
  title: string;
  items: MentionItem[];
}

const norm = (s: string) => s.trim().toLowerCase();

/** The groups for a query (the words typed after the @). Empty groups drop out. */
export function mentionGroups(
  query: string,
  people: readonly MentionPerson[],
  routines: readonly MentionRoutine[],
  agent: MentionAgent | null,
  known: readonly KnownPerson[] = [],
  threads: readonly MentionThread[] = [],
): MentionGroup[] {
  const q = norm(query);
  const inThread = new Set(people.map((p) => norm(p.name)));
  const hit = (name: string) => q === "" || norm(name).includes(q);
  const groups: MentionGroup[] = [
    {
      title: "People in this conversation",
      items: people
        .filter((p) => hit(p.name))
        .map((p) => ({ kind: "person" as const, key: `person:${p.name}`, name: p.name })),
    },
    {
      title: "People you know",
      items: known
        .filter((k) => !(k.name !== null && inThread.has(norm(k.name))))
        .map((k) => ({
          kind: "known" as const,
          key: `known:${k.email.toLowerCase()}`,
          name: k.name ?? k.email,
          email: k.email,
          relationship: k.relationship,
        })),
    },
    {
      title: "Routines",
      items: routines
        .filter((r) => hit(r.name))
        .map((r) => ({ kind: "routine" as const, key: `routine:${r.id}`, name: r.name, icon: r.icon })),
    },
    {
      title: "Threads",
      items: threads
        .filter((t) => t.title.trim() !== "" && hit(t.title))
        .slice(0, THREADS_SHOWN)
        .map((t, _i, shown) => {
          // Two threads with one title are told apart by a number, since the title is what gets written and matched.
          const twins = shown.filter((o) => o.title === t.title);
          const name = twins.length > 1 ? `${t.title} (${twins.indexOf(t) + 1})` : t.title;
          return { kind: "thread" as const, key: `thread:${t.id}`, name, threadId: t.id };
        }),
    },
    {
      title: "AI employees",
      items:
        agent && hit(agent.name)
          ? [
              {
                kind: "agent" as const,
                key: `agent:${agent.name}`,
                name: agent.name,
                owner: agent.owner,
                slug: agent.slug,
              },
            ]
          : [],
    },
  ];
  return groups.filter((g) => g.items.length > 0);
}

/** The text a pick writes into the composer. A person or the agent is "@Name"; a routine is "@Routine name". */
export function mentionText(item: MentionItem): string {
  return `@${item.name}`;
}

/** The @ query under the caret: an "@" that starts a word, then the letters after it up to the
 * caret, with no line break in between. Null when the caret is not in one. */
export function activeMention(text: string, caret: number): { start: number; query: string } | null {
  const before = text.slice(0, caret);
  const at = before.lastIndexOf("@");
  if (at < 0) return null;
  if (at > 0 && !/\s/.test(before.charAt(at - 1))) return null;
  const query = before.slice(at + 1);
  if (/[\n\r]/.test(query)) return null;
  return { start: at, query };
}

/** Writes a pick over the active @ query, with a space after it, and puts the caret after the space. */
export function insertMention(text: string, caret: number, item: MentionItem): { text: string; caret: number } {
  const active = activeMention(text, caret);
  if (!active) return { text, caret };
  const insert = `${mentionText(item)} `;
  const next = text.slice(0, active.start) + insert + text.slice(caret);
  return { text: next, caret: active.start + insert.length };
}

/** The flat list of items in menu order, for arrow-key movement. */
export function flatItems(groups: readonly MentionGroup[]): MentionItem[] {
  return groups.flatMap((g) => g.items);
}

/** Everything @ can mention in one thread. */
export interface MentionSource {
  /** Must be one fixed function for the life of the composer (it is called as a hook). A hook that finds people you know for what is typed after the @ (null when no @ is open); left out where there is no memory. */
  useKnown?: (query: string | null) => KnownPerson[];
  people: MentionPerson[];
  routines: MentionRoutine[];
  agent: MentionAgent | null;
  /** The owner's other threads, for pointing a message at one. Left out where there are none to point at. */
  threads?: MentionThread[];
}

/** The threads a sent message points at: those picked from the menu whose "@Title" is still in the text, each once. */
export function pickedThreads(
  text: string,
  picks: ReadonlyMap<string, string>,
): { kind: "thread"; threadId: string }[] {
  const out: { kind: "thread"; threadId: string }[] = [];
  for (const [title, threadId] of picks) {
    if (!namedIn(text, `@${title}`) || out.some((m) => m.threadId === threadId)) continue;
    out.push({ kind: "thread", threadId });
  }
  // The server takes at most five (convex/lib/mentions.ts MAX_MENTIONS); more would refuse every send.
  return out.slice(0, MAX_THREAD_MENTIONS);
}

/** Most threads one message can point at: the server's limit. */
export const MAX_THREAD_MENTIONS = 5;

/** Whether the written mention is in the text as a whole mention: at the start or after a space, and not run on into more letters. */
function namedIn(text: string, written: string): boolean {
  let from = 0;
  for (;;) {
    const at = text.indexOf(written, from);
    if (at < 0) return false;
    const before = at === 0 || /\s/.test(text.charAt(at - 1));
    const after = text.charAt(at + written.length);
    if (before && (after === "" || !/[\p{L}\p{N}]/u.test(after))) return true;
    from = at + 1;
  }
}
