// What the Permissions page lists and how it words it. Pure, so it can be tested.

export type ToolMode = "auto" | "ask" | "trusted" | "always_allow";

export type ToolRow = {
  tool: string;
  title: string;
  mode: ToolMode;
  /** False for an action that always asks: there is nothing to allow. */
  canAlwaysAllow: boolean;
};

/** The version of the assistant these settings belong to: the one threads.list's default and an approval card's "Always allow"
 * use (convex/lib/runLog.ts DEFAULT_AGENT_VERSION_KEY; a test keeps the two the same). */
export const DEFAULT_AGENT_KEY = "chat@1";

const sentence = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

export const toolTitle = (row: ToolRow) => sentence(row.title);

/** The two lists: what you've allowed to run without asking, and everything that still waits for your Go. */
export function splitTools(rows: ToolRow[]): { allowed: ToolRow[]; asking: ToolRow[] } {
  const byTitle = (a: ToolRow, b: ToolRow) => a.title.localeCompare(b.title);
  return {
    allowed: rows.filter((r) => r.mode === "always_allow").sort(byTitle),
    asking: rows.filter((r) => r.mode !== "always_allow").sort(byTitle),
  };
}
