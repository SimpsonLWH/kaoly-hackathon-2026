import { useQuery } from "../backend/react";
import type { FunctionReturnType } from "../backend/server";
import { useMemo } from "react";
import { formatDuration } from "../content-helpers";
import type { LogRow } from "../content-types";
import { api } from "./backend";

// The Logs page's rows, live from runs.log (convex/runs.ts): each of your runs as one row, in the page's
// own shape, with its steps under it. Plain words only.

export type RunLog = FunctionReturnType<typeof api.runs.log>;
export type RunLogRow = LogRow & { steps: { id: string; text: string }[] };

const STATUS: Record<RunLog[number]["status"], string> = {
  running: "Working",
  waiting_approval: "Waiting for your Go",
  waiting_user_input: "Waiting for your answer",
  needs_attention: "Needs your attention",
  succeeded: "Done",
  failed: "Failed",
  canceled: "Stopped",
};

/** Tool steps end in the guard's answer as a code ("search your email: allow"); the page says it in words. */
const DECISIONS: Record<string, string> = {
  allow: "Allowed",
  needs_approval: "Waiting for your Go",
  deny: "Not allowed",
};
export function plainDecision(text: string): string {
  return text.replace(
    /(:\s*)(allow|needs_approval|deny)\b/g,
    (_m, lead: string, code: string) => `${lead}${DECISIONS[code]}`,
  );
}

/** A step line in the page's words: the guard's answer in words, the product's name with its capital, and no internal character count. */
export function plainStep(text: string): string {
  return plainDecision(text)
    .replace(/\bmagic browser\b/g, "Magic browser")
    .replace(/^Replied \(\d[\d,]* characters?\)/, "Replied");
}

/** The same line several times in a row reads as one line and a count; it keeps the first one's time. */
export function collapseSteps(steps: { id: string; text: string; ms: number }[]): { id: string; text: string }[] {
  const out: { id: string; text: string; ms: number; same: number }[] = [];
  for (const step of steps) {
    const last = out.at(-1);
    if (last && last.text === step.text) last.same += 1;
    else out.push({ ...step, same: 1 });
  }
  return out.map(({ id, text, ms, same }) => ({
    id,
    // A step under a second has no time worth showing ("0:00" reads as a broken clock).
    text: `${text}${same > 1 ? ` (${same} times)` : ""}${ms < 1000 ? "" : ` · ${formatDuration(ms / 1000)}`}`,
  }));
}

const took = (ms: number) => formatDuration(ms / 1000);

const TARGET_MAX = 60;

/** A run's title on one line: a long one is cut at a word, with an ellipsis, never in the middle of a word. */
export function shortTarget(title: string): string {
  const line = title.replace(/\s+/g, " ").trim();
  if (!line) return "Untitled";
  if ([...line].length <= TARGET_MAX) return line;
  const cut = [...line].slice(0, TARGET_MAX).join("");
  const space = cut.lastIndexOf(" ");
  return `${(space > TARGET_MAX / 2 ? cut.slice(0, space) : cut).trimEnd()}…`;
}

export function runLogRows(runs: RunLog): RunLogRow[] {
  return runs.map((run: any) => ({
    id: run._id,
    at: run.startedAt,
    action: STATUS[run.status],
    target: shortTarget(run.threadTitle),
    source: "thread",
    who: "You",
    outcome: run.error ?? (run.durationMs === null ? "still going" : `took ${took(run.durationMs)}`),
    steps: collapseSteps(
      run.steps.map((step: any, i: any) => {
        // A tool step's row counts its own tries. A model step is tried again only when a later model step answers the
        // same turn (the same callId) as a later attempt. Rows without a callId are never claimed to be retries.
        const tried =
          step.kind === "tool"
            ? step.attempt > 1
            : step.callId !== null &&
              run.steps
                .slice(i + 1)
                .some(
                  (later: any) => later.kind === "model" && later.callId === step.callId && later.attempt > step.attempt,
                );
        return { id: step._id, text: `${plainStep(step.summary)}${tried ? ", tried again" : ""}`, ms: step.ms };
      }),
    ),
  }));
}

/** Your recent runs, newest first. Null while loading. */
export function useRunLog(): RunLogRow[] | null {
  const runs = useQuery(api.runs.log, {});
  return useMemo(() => (runs === undefined ? null : runLogRows(runs)), [runs]);
}
