// The thread details card's rules, without the screen: its five sections (one open at a time), which
// permission options show, what their captions say, when Save is live, and the date on the Today row.

import type { MenuGroup } from "./popup-menu";
import type { AgentMode } from "./types";

/** What each approval level is called. */
export const MODE_NAMES: Record<AgentMode, string> = { auto: "Auto", balanced: "Balanced", strict: "Strict" };

/** The assistant's own name until its identity loads (never the product name). */
export const AGENT_NAME = "AI employee";

/** The accordion's sections, in order. */
export const DETAIL_SECTIONS = ["today", "resources", "work", "people", "permissions", "settings"] as const;
export type DetailSection = (typeof DETAIL_SECTIONS)[number];

/** Clicking a section opens it and closes the one that was open; clicking the open one closes it. */
export function toggleSection(current: DetailSection | null, next: DetailSection): DetailSection | null {
  return current === next ? null : next;
}

/** Permissions shows Auto and Strict. A thread set to Balanced keeps that option visible too,
 * so its current setting is never hidden. */
export function permissionOptions(current: AgentMode | undefined): AgentMode[] {
  return current === "balanced" ? ["auto", "balanced", "strict"] : ["auto", "strict"];
}

/** The composer's approval-level menu: Auto and Strict (and Balanced while a thread has it), the current one ticked. */
export function approvalMenu(current: AgentMode, pick: (mode: AgentMode) => void, why?: string): MenuGroup[] {
  return [
    {
      label: "Approval level",
      rows: permissionOptions(current).map((mode) => ({
        label: MODE_NAMES[mode],
        // The level in force says why it applies, in the row itself, beside the switch.
        note: mode === current && why ? [PERMISSION_HELP[mode], why].filter(Boolean).join(" ") : PERMISSION_HELP[mode],
        checked: mode === current,
        onSelect: () => pick(mode),
      })),
    },
  ];
}

/** Why the level in force applies, in plain words. A new chat starts on Auto; a chat with other people starts on what they call for
 * (Strict unless everyone is someone you trust) unless you chose a level yourself. */
export function approvalWhy(mode: AgentMode, shared: boolean): string {
  if (!shared) return mode === "auto" ? "New chats start here." : "Set for this chat.";
  if (mode === "strict") return "This chat is shared, so it starts here until you choose another level.";
  if (mode === "balanced") return "This chat is shared with people you haven't marked as trusted.";
  return "Everyone in this chat is someone you trust.";
}

export const PERMISSION_HELP: Partial<Record<AgentMode, string>> = {
  auto: "Kaoly checks with you before it sends anything new.",
  strict: "Kaoly checks with you before it changes or sends anything.",
};

/** Save is live once the permission or the instructions differ from what's saved. */
export function panelDirty(
  saved: { mode: AgentMode; instructions: string },
  draft: { mode: AgentMode; instructions: string },
): boolean {
  return draft.mode !== saved.mode || draft.instructions.trim() !== saved.instructions.trim();
}

/** The Today row's date: "Wed, October" and the day number on its own (set in bold). */
export function todayLabel(now: Date): { head: string; day: string } {
  const parts = new Intl.DateTimeFormat("en-US", { weekday: "short", month: "long", day: "numeric" }).formatToParts(
    now,
  );
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return { head: `${get("weekday")}, ${get("month")}`, day: get("day") };
}

export type RunStatus =
  | "running"
  | "succeeded"
  | "failed"
  | "canceled"
  | "waiting_approval"
  | "waiting_user_input"
  | "needs_attention";

export type OutcomeRun = {
  _id: string;
  status: RunStatus;
  startedAt: number;
  durationMs: number | null;
  error: string | null;
};

const OUTCOME_WORDS: Record<RunStatus, string> = {
  running: "Working on it",
  succeeded: "Done",
  failed: "Didn't finish",
  canceled: "Stopped",
  waiting_approval: "Waiting for your Go",
  waiting_user_input: "Waiting for your answer",
  needs_attention: "Needs you",
};

/** One line for a run in Recent work: what happened, then how long it took when it is over. */
export function outcomeLine(run: Pick<OutcomeRun, "status" | "durationMs">): string {
  const what = (OUTCOME_WORDS as Record<string, string | undefined>)[run.status] ?? "Finished";
  if (run.durationMs === null) return what;
  const s = Math.max(1, Math.floor(run.durationMs / 1000));
  const took = s < 60 ? `${s} sec` : s < 3600 ? `${Math.floor(s / 60)} min` : `${Math.floor(s / 3600)} hr`;
  return `${what} in ${took}`;
}
