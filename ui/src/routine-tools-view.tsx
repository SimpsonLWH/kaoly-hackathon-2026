import { useRef } from "react";
import type { RoutineRun } from "./data/routine-runs";
import { TIcon } from "./glyphs";
import { type ApplyResult, PageSummary, TalkToPage, useVisibleChange } from "./page-talk";
import { go } from "./router";
import { type Change, replyTo } from "./routine-tools-chat-model";
import {
  consequence,
  MODE_LABEL,
  modeLine,
  offered,
  type RoutineToolMode,
  type RoutineToolRow,
  summaryLine,
  toolIcon,
  toolTitle,
} from "./routine-tools-model";
import { Group, Row } from "./settings-parts";
import { SettingsSelect } from "./settings-select";
import "./settings-modal.css";
import "./routine-tools.css";

// A routine's permissions page, laid out like the Settings pages: your Pemble's face with one plain line about what is set, a box to
// talk to the page, a row for each action or draft the routine uses (with an icon, what it means and a dropdown for whether it asks
// every time, follows your usual settings, or just does it), and what happened the last few times it ran. Shown when the
// "routine-tools" feature is on.

export type RoutineToolsViewProps = {
  routineId: string;
  /** The routine's name, once known. */
  name?: string;
  /** Null while loading. */
  rows: RoutineToolRow[] | null;
  problem?: string | null;
  busy: ReadonlySet<string>;
  /** Saves one step's mode; false when it did not go through. */
  onMode: (row: RoutineToolRow, mode: RoutineToolMode) => Promise<boolean>;
  /** Your Pemble: its face and name for the top of the page, and the box to talk to it. */
  pemble?: { name: string; slug: string };
  /** The routine's latest runs, newest first; null while loading, left out when there is no way to read them. */
  runs?: RoutineRun[] | null;
};

const DAY = 86_400_000;

/** "Today, 8:00 AM", "Yesterday, 8:00 AM" or "Mon 27 Oct, 8:00 AM". */
export function whenRan(at: number, now = Date.now()): string {
  const d = new Date(at);
  const time = d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  const start = (t: number) => new Date(t).setHours(0, 0, 0, 0);
  const days = Math.round((start(now) - start(at)) / DAY);
  if (days === 0) return `Today, ${time}`;
  if (days === 1) return `Yesterday, ${time}`;
  return `${d.toLocaleDateString([], { weekday: "short", day: "numeric", month: "short" })}, ${time}`;
}

const HOW: Record<string, string> = {
  schedule: "On its schedule",
  manual: "Run by you",
  calendar_start: "At the start of a meeting",
};

/** How a run ended, in words. */
export function outcome(run: RoutineRun): string {
  if (run.live) return run.status === "running" ? "Running" : "Needed you";
  if (run.unsent === "expired") return "Expired, not sent";
  if (run.unsent === "refused") return "Not sent";
  if (run.unsent === "waiting") return "Waiting for your Go";
  if (run.status === "succeeded") return "Done";
  if (run.status === "canceled" || run.status === "cancelled") return "Stopped";
  if (run.status === "failed") return "Didn't finish";
  return "Needed you";
}

export function RoutineToolsView({
  routineId,
  name,
  rows,
  problem,
  busy,
  onMode,
  pemble,
  runs,
}: RoutineToolsViewProps) {
  const visible = useVisibleChange();
  // What is set right now, for checking a proposal when you say yes.
  const latest = useRef(rows);
  latest.current = rows;

  // A change is made on the real control: scroll to it, change it, light it. Each is checked against what it was proposed against.
  const apply = async (changes: Change[]): Promise<ApplyResult> => {
    const now = latest.current ?? [];
    if (changes.some((c) => now.find((r) => r.tool === c.tool)?.mode !== c.from)) return "stale";
    let done = 0;
    for (const c of changes) {
      const row = latest.current?.find((r) => r.tool === c.tool);
      if (!row) return done > 0 ? "partial" : "failed";
      if (busy.has(c.tool)) return done > 0 ? "partial" : "failed";
      const ok = await visible.change({ row: c.tool }, () => onMode(row, c.mode));
      if (!ok) return done > 0 ? "partial" : "failed";
      done++;
    }
  };

  return (
    <div className="settings-page routine-tools">
      <section className="settings-sheet" aria-labelledby="routine-tools-title">
        <header className="settings-head">
          <button type="button" className="routine-tools-back" onClick={() => go({ name: "routine", id: routineId })}>
            Back to {name ?? "the routine"}
          </button>
          <h1 id="routine-tools-title" className="settings-title">
            Permissions
          </h1>
          {!pemble && (
            <p className="settings-lede">
              What {name ?? "this routine"} can do on its own. Anything you set to ask waits for your yes every time.
            </p>
          )}
        </header>
        {pemble && (
          <PageSummary slug={pemble.slug}>
            {rows ? summaryLine(rows) : `Looking at what ${name ?? "this routine"} does…`}
          </PageSummary>
        )}
        {pemble && (
          <TalkToPage<Change>
            plain
            name={pemble.name}
            reply={(said) => replyTo(said, latest.current)}
            apply={apply}
            onApplied={visible.settle}
          />
        )}
        {!rows && !problem && !pemble && <p className="empty">Looking at what this routine does…</p>}
        {rows && rows.length === 0 && !pemble && (
          <p className="empty">This routine doesn't do anything that needs your say.</p>
        )}
        {rows && rows.length > 0 && (
          <Group title="Steps">
            {rows.map((row) => (
              <Row
                key={row.tool}
                rowId={row.tool}
                flash={visible.lit.row === row.tool}
                icon={<TIcon name={toolIcon(row)} size={20} />}
                label={toolTitle(row)}
                detail={`${consequence(row)} ${modeLine(row)}`}
              >
                <div className={busy.has(row.tool) ? "routine-tool-busy" : undefined}>
                  <SettingsSelect
                    label={toolTitle(row)}
                    value={row.mode}
                    options={offered(row).map((value) => ({ value, label: MODE_LABEL[value] }))}
                    onChange={(mode) => {
                      if (!busy.has(row.tool) && mode !== row.mode) void onMode(row, mode as RoutineToolMode);
                    }}
                  />
                </div>
              </Row>
            ))}
          </Group>
        )}
        {problem && (
          <p className="problem" role="alert">
            {problem}
          </p>
        )}
        {runs && runs.length > 0 && (
          <Group title="What happened last time">
            {runs.slice(0, 3).map((run) => (
              <Row
                key={run.runId}
                label={`${whenRan(run.startedAt)}${run.test ? " (test run)" : ""}`}
                detail={[HOW[run.trigger], run.summary].filter(Boolean).join(" · ") || undefined}
              >
                <span className="routine-run-outcome">{outcome(run)}</span>
              </Row>
            ))}
          </Group>
        )}
      </section>
    </div>
  );
}
