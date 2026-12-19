// Pure helpers for the helper strip: the helpers a thread's AI employee has called in, as the server lists them, and the one
// line that sums them up (convex/subagents.ts `listForThread`, parity row 5.13). The words of each row are fixed by the
// server; nothing here shows a helper's name or its inner workings.

export type HelperStatus =
  | "running"
  | "waiting_approval"
  | "waiting_user_input"
  | "needs_attention"
  | "succeeded"
  | "failed"
  | "canceled";

export interface HelperRow {
  runId: string;
  parentRunId: string | null;
  status: HelperStatus;
  statusLine: string;
  /** One plain line on what the helper is doing; absent until the server sends it. */
  topic?: string;
  /** Set when the helper has a thread of its own to open. */
  helperThreadId: string | null;
  startedAt: number;
  endedAt: number | null;
}

const ACTIVE: ReadonlySet<HelperStatus> = new Set([
  "running",
  "waiting_approval",
  "waiting_user_input",
  "needs_attention",
]);

/** Whether any helper is going, so the AI employee is shown typing. */
export const anyWorking = (rows: readonly HelperRow[]): boolean => rows.some((r) => r.status === "running");

/** Whether a helper is still going or waiting on someone. */
export const isActive = (s: HelperStatus): boolean => ACTIVE.has(s);

/** The strip's summary: "2 helpers working", "1 helper waiting on you", "3 helpers done". Null when there are none. */
export function helperSummary(rows: readonly HelperRow[]): string | null {
  if (rows.length === 0) return null;
  const waiting = rows.filter(
    (r) => r.status === "waiting_approval" || r.status === "waiting_user_input" || r.status === "needs_attention",
  ).length;
  const working = rows.filter((r) => r.status === "running").length;
  const noun = (n: number) => `${n} ${n === 1 ? "helper" : "helpers"}`;
  if (waiting > 0 && working > 0) return `${noun(working)} working, ${waiting} waiting on you`;
  if (waiting > 0) return `${noun(waiting)} waiting on you`;
  if (working > 0) return `${noun(working)} working`;
  const failed = rows.filter((r) => r.status === "failed").length;
  if (failed > 0) return `${noun(rows.length)}, ${failed} didn't finish`;
  return `${noun(rows.length)} done`;
}

/** How long a helper has been going, or took: "2 min", "45 s". */
export function helperTime(row: Pick<HelperRow, "startedAt" | "endedAt">, now: number): string {
  const s = Math.max(0, Math.round(((row.endedAt ?? now) - row.startedAt) / 1000));
  if (s < 60) return `${s} s`;
  const min = Math.floor(s / 60);
  if (min < 60) return `${min} min`;
  return `${Math.floor(min / 60)} hr ${min % 60} min`;
}

/** Working and waiting helpers first, then the rest, each newest first. */
export function inOrder(rows: readonly HelperRow[]): HelperRow[] {
  return [...rows].sort((a, b) => Number(isActive(b.status)) - Number(isActive(a.status)) || b.startedAt - a.startedAt);
}
