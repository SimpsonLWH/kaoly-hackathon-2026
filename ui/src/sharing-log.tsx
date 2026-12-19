import { useState } from "react";
import { isClaim, type ShareRow, useSharingActions, useSharingLog } from "./data/sharing";
import { askConfirm } from "./dialogs";
import { LoadBoundary } from "./load-boundary";
import { errorText, Group } from "./settings-parts";
import { Button } from "./ui";
import "./sharing-log.css";

// What your AI employee shared: every time it answered a teammate's AI employee for you, newest first, with the question, what it said and where
// that came from. Anything can be marked private, and your AI employee then never shares it again.

export function SharingLogPage() {
  return (
    <LoadBoundary>
      <p className="lead settings-lead">
        When a teammate's AI employee asks yours something, it answers from your work and writes it down here. Anything you
        keep private is never shared again.
      </p>
      <Chunk cursor={undefined} />
    </LoadBoundary>
  );
}

function Chunk(props: { cursor: string | undefined }) {
  const page = useSharingLog(props.cursor);
  const [older, setOlder] = useState(false);
  if (page === undefined) return <p className="empty">Loading…</p>;
  if (page.rows.length === 0 && props.cursor === undefined)
    return <p className="empty">Nothing yet. Your AI employee hasn't answered anyone for you.</p>;
  return (
    <>
      <Group title={props.cursor === undefined ? "Newest first" : "Earlier"}>
        {page.rows.map((r) => (
          <ShareItem key={r.id} row={r} />
        ))}
      </Group>
      {page.more && !older && (
        <div className="slog-more">
          <Button kind="secondary" onClick={() => setOlder(true)}>
            Show earlier
          </Button>
        </div>
      )}
      {older && <Chunk cursor={page.continueCursor} />}
    </>
  );
}

const VIA: Record<ShareRow["via"], string> = {
  a2a: "asked your AI employee",
  team_memory: "used what you shared with the team",
  capped: "asked a lot, so it waited for your yes",
};

export function whenText(at: number, now: number = Date.now()): string {
  const mins = Math.floor((now - at) / 60_000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours} h ago`;
  return new Date(at).toLocaleDateString(undefined, { day: "numeric", month: "short" });
}

function ShareItem(props: { row: ShareRow }) {
  const { row } = props;
  const actions = useSharingActions();
  const [done, setDone] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const held = row.via === "capped";
  async function keepPrivate() {
    const ok = await askConfirm({
      title: "Keep this private?",
      body: "Your AI employee won't share it again, and it's taken out of what the team knows.",
      confirmLabel: "Keep private",
    });
    if (!ok) return;
    setProblem(null);
    try {
      await actions.markPrivate(row.sources);
      setDone(true);
    } catch (err) {
      setProblem(errorText(err));
    }
  }
  return (
    <div className="slog-row">
      <div className="slog-head">
        <span className="slog-who">
          {row.asker} {VIA[row.via]}
        </span>
        <span className="slog-when">{whenText(row.at)}</span>
      </div>
      <p className="slog-question">{row.question}</p>
      {!held && <p className="slog-said">{row.shared}</p>}
      {!held && row.sources.length > 0 && (
        <p className="slog-sources">
          From{" "}
          {row.sources
            .map((s) => (isClaim(s) ? "your memory" : s.ref))
            .filter((x, i, a) => a.indexOf(x) === i)
            .join(", ")}
        </p>
      )}
      {!held && row.sources.length > 0 && (
        <div className="slog-actions">
          {done ? (
            <span className="slog-private">Private</span>
          ) : (
            <Button kind="text" onClick={() => void keepPrivate()} label={`Keep private: ${row.question}`}>
              Keep private
            </Button>
          )}
        </div>
      )}
      {problem && (
        <p className="problem" role="alert">
          {problem}
        </p>
      )}
    </div>
  );
}
