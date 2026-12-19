import { Component, type ReactNode, useEffect, useId, useRef, useState } from "react";
import { useThreadData } from "./data/thread-source";
import { TIcon } from "./glyphs";
import { anyWorking, type HelperRow, helperSummary, helperTime, isActive } from "./helpers-model";
import { go } from "./router";
import "./helpers-strip.css";

// The helpers your AI employee called in for this thread, above the composer: one line that sums them up, and a list that opens
// under it. Each row says what it is doing in plain words, never the helper's name. A helper with a thread of its own opens it.

// A live query throws when the backend refuses it, which would take the whole thread down. The strip is extra, so a refusal
// just leaves it out.
class Quietly extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}

export function HelperStrip({ threadId, slug }: { threadId: string; slug: string }) {
  return (
    <Quietly key={threadId}>
      <Helpers threadId={threadId} slug={slug} />
    </Quietly>
  );
}

// The time of day, ticking every second while something is going, so the elapsed seconds count up.
function useNow(ticking: boolean): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    setNow(Date.now());
    if (!ticking) return;
    const id = setInterval(() => setNow(Date.now()), 1_000);
    return () => clearInterval(id);
  }, [ticking]);
  return now;
}

function Helpers({ threadId, slug }: { threadId: string; slug: string }) {
  const { useThreadHelpers } = useThreadData();
  const rows = useThreadHelpers(threadId);
  const now = useNow(!!rows?.some((r) => isActive(r.status)));
  if (!rows || rows.length === 0) return null;
  return <HelperList rows={rows} now={now} slug={slug} />;
}

// False while the tab is hidden, so the typing motion stops instead of running unseen.
function useTabVisible(): boolean {
  const [visible, setVisible] = useState(
    () => typeof document === "undefined" || document.visibilityState !== "hidden",
  );
  useEffect(() => {
    const on = () => setVisible(document.visibilityState !== "hidden");
    document.addEventListener("visibilitychange", on);
    return () => document.removeEventListener("visibilitychange", on);
  }, []);
  return visible;
}

export function HelperList({ rows, now, slug }: { rows: HelperRow[]; now: number; slug: string }) {
  // Open while something is going, until you press it; after that it stays as you left it.
  const [chosen, setChosen] = useState<boolean | null>(null);
  const open = chosen ?? rows.some((r) => isActive(r.status));
  const id = useId();
  const summary = helperSummary(rows);
  const working = anyWorking(rows);
  const visible = useTabVisible();
  // One small settle when the last helper finishes and your AI employee stands up again; never on the first look.
  const was = useRef(working);
  const [settling, setSettling] = useState(false);
  useEffect(() => {
    if (was.current && !working) setSettling(true);
    was.current = working;
  }, [working]);
  return (
    <section className="helper-strip" aria-label="Helpers">
      <button
        type="button"
        className="helper-head"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setChosen(!open)}
      >
        <TIcon name="chevronDown" size={14} />
        {/* Your own AI employee beside the summary: typing while a helper works, standing otherwise. The only picture in the strip. */}
        <img
          className={`helper-pemble${working ? " typing" : ""}${working && !visible ? " paused" : ""}${settling && !working ? " settle" : ""}`}
          src={working ? `/mascots/typing/${slug}.png` : `/mascots/${slug}.png`}
          alt=""
          onAnimationEnd={() => setSettling(false)}
        />
        <span>{summary}</span>
      </button>
      {open && (
        <ul id={id} className="helper-list" aria-label="Helpers">
          {rows.map((r) => (
            <li key={r.runId} className={`helper-row${isActive(r.status) ? " on" : ""}`}>
              <span className="helper-line">{r.topic ?? r.statusLine}</span>
              {r.topic && <span className="helper-status">{r.statusLine}</span>}
              <span className="helper-time">{helperTime(r, now)}</span>
              {r.helperThreadId && (
                <button
                  type="button"
                  className="text-action"
                  aria-label={`Open helper: ${r.statusLine}`}
                  onClick={() => go({ name: "job", id: r.helperThreadId as string })}
                >
                  Open
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
