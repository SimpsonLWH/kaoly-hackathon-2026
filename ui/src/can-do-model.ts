// What your AI employee can do, in plain words: each action and how much it may do on its own, the things that always ask, and who may give
// it instructions. Pure data and rules for the "What your AI employee can do" page.

/** How much of an action your AI employee does on its own. */
export type Level = "ask" | "trusted" | "do";

export const LEVEL_LABEL: Record<Level, string> = {
  ask: "Ask",
  trusted: "Unless trusted",
  do: "Just do it",
};

/** What each step means in full, for a tooltip and the line under the section heading. */
export const LEVEL_MEANING: Record<Level, string> = {
  ask: "I wait for your yes every time.",
  trusted: "I ask unless it's someone you trust.",
  do: "I go ahead. A new person still asks.",
};

export interface ActionSpec {
  id: string;
  title: string;
  /** What it means, in one line. */
  line: string;
  /** The steps offered. An action that never involves another person has no "someone you trust" step. */
  levels: Level[];
  /** No tool behind it yet: shown as "Coming soon" and disabled, never as a control that does nothing. */
  soon?: boolean;
}

const WITH_PEOPLE: Level[] = ["ask", "trusted", "do"];
const ALONE: Level[] = ["ask", "do"];

export const ACTIONS: ActionSpec[] = [
  { id: "send-email", title: "Send an email", line: "A new email, written by me.", levels: WITH_PEOPLE },
  { id: "reply", title: "Reply in a thread", line: "Answer an email conversation.", levels: WITH_PEOPLE, soon: true },
  {
    id: "create-event",
    title: "Create a calendar event",
    line: "Put a meeting in your calendar and invite people.",
    levels: ALONE,
  },
  {
    id: "edit-drive",
    title: "Edit Drive files",
    line: "Change a document or spreadsheet that is yours.",
    levels: ALONE,
    soon: true,
  },
  {
    id: "tidy-mail",
    title: "Label and archive mail",
    line: "Tidy your inbox. Nothing is deleted.",
    levels: ALONE,
    soon: true,
  },
];

/** Things that always wait for your yes, whatever else is set. */
export const ALWAYS_ASKS: { id: string; title: string; line?: string }[] = [
  { id: "money", title: "Spending money" },
  { id: "delete", title: "Deleting anything" },
  { id: "invites", title: "Answering invites and changing or cancelling events" },
  { id: "settings", title: "Changing your settings, connections or what I remember" },
  { id: "share", title: "Sharing a file with anyone outside" },
  { id: "stranger", title: "Writing to someone you've never emailed" },
];

/** The level shown when nothing has been chosen: ask every time. */
export const DEFAULT_LEVEL: Level = "ask";

/** A level an action does not offer is shown as the nearest one it does (never "someone you trust" for an action with no people). */
export function levelFor(spec: ActionSpec, chosen: Level | undefined): Level {
  const level = chosen ?? DEFAULT_LEVEL;
  if (spec.levels.includes(level)) return level;
  return level === "trusted" ? "ask" : DEFAULT_LEVEL;
}

/** How many actions your AI employee does on its own to some degree, for the summary line. */
export function loosened(levels: Record<string, Level | undefined>): number {
  return ACTIONS.filter((a) => levelFor(a, levels[a.id]) !== "ask").length;
}

/** How a new chat starts, in plain words. A chat that already exists keeps the way it is set. */
export const START_LABEL = { auto: "Auto", balanced: "Balanced", strict: "Strict" } as const;
/** What each way means for chats started for you (by others, an email or a routine): only Auto and Strict apply there. */
export const OWN_START_MEANING = {
  auto: "In chats started for you, anyone in the chat can ask me. Sends and changes wait for your yes.",
  balanced: "In chats started for you, only you can ask me. Sends and changes wait for your yes.",
  strict:
    "In chats started for you, only you can ask me, and I ask before every action, even ones you set to go ahead.",
} as const;
export const START_MEANING = {
  auto: "Anyone in the chat can ask me. Sends and changes wait for your yes.",
  balanced: "Only you can ask me. Sends and changes wait for your yes.",
  strict: "Only you can ask me, and I ask before every action, even ones you set to go ahead.",
} as const;
