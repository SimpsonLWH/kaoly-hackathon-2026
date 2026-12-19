import type { GlyphName } from "./glyphs";

// A routine's tool permissions: what each action or draft the routine uses does when the routine runs it. Pure, so it can be tested.

export type RoutineToolMode = "auto" | "ask" | "always_allow";

export type RoutineToolRow = {
  tool: string;
  title: string;
  class: "act" | "draft";
  mode: RoutineToolMode;
  /** False for an action that always asks: "Just do it" is not offered. */
  canAlwaysAllow: boolean;
};

export const MODE_LABEL: Record<RoutineToolMode, string> = {
  auto: "As usual",
  ask: "Always ask",
  always_allow: "Just do it",
};

const sentence = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
export const toolTitle = (row: RoutineToolRow) => sentence(row.title);

/** The modes a row offers, in order. A draft only ever asks, so it has no "Just do it". */
export function offered(row: RoutineToolRow): RoutineToolMode[] {
  // A mode already set always shows, so the control and the line under it agree.
  return row.canAlwaysAllow || row.mode === "always_allow" ? ["auto", "ask", "always_allow"] : ["auto", "ask"];
}

/** What a mode means for this row, in plain words. */
export function modeLine(row: RoutineToolRow): string {
  if (row.mode === "ask") return "Waits for your yes every time.";
  if (row.mode === "always_allow") return "Goes ahead without asking.";
  if (isLabel(row)) return "Follows your usual settings.";
  return row.class === "draft" ? "Saved for you to look at." : "Follows what you've set on Your Pemble.";
}

// Labelling is stored as a draft-class step, but it changes no message and nothing is saved to read.
const isLabel = (row: RoutineToolRow) => /\blabel/i.test(row.title);

const lower = (row: RoutineToolRow) => row.title.toLowerCase();
const joined = (items: string[]) =>
  items.length <= 1 ? (items[0] ?? "") : `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;

/** What is set right now, in your Pemble's voice, built from the real steps. */
export function summaryLine(rows: readonly RoutineToolRow[]): string {
  if (rows.length === 0) return "This routine doesn't do anything that needs your say.";
  const ask = rows.filter((r) => r.mode === "ask");
  const free = rows.filter((r) => r.mode === "always_allow");
  if (ask.length === 0 && free.length === 0) return "I follow your usual settings for everything this routine does.";
  const parts: string[] = [];
  if (ask.length > 0) parts.push(`I ask you before I ${joined(ask.map(lower))}.`);
  if (free.length > 0) parts.push(`I ${joined(free.map(lower))} without asking.`);
  if (rows.length > ask.length + free.length) parts.push("Everything else follows your usual settings.");
  return parts.join(" ");
}

/** The glyph for a step: mail, a calendar, or a draft. */
export function toolIcon(row: RoutineToolRow): GlyphName {
  const title = row.title.toLowerCase();
  if (/(calendar|invite|event|meeting)/.test(title)) return "calendar";
  if (row.class === "draft") return "pencil";
  if (/(mail|message)/.test(title)) return "mail";
  return "bolt";
}

/** What doing this step means, in one plain line. */
export function consequence(row: RoutineToolRow): string {
  if (isLabel(row)) return "Only sorts your mail; nothing is sent.";
  return row.class === "draft" ? "Stays a draft until you send it." : "Goes out as you.";
}
