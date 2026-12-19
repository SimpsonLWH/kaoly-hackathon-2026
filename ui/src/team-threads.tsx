import { useRef, useState } from "react";
import { type TeamThreadRow, useTeamThreads } from "./data/team-threads";
import type { MyTeam } from "./data/teams";
import { TIcon } from "./glyphs";
import { LoadBoundary } from "./load-boundary";
import { go } from "./router";
import { whenRan } from "./routine-tools-view";
import { Button } from "./ui";
import "./team-threads.css";

// The team's chats: every chat the team has, newest first, and a button to start one (convex/threads.ts listTeam and create). A chat opens the
// same way as any of yours.

export function TeamThreads(props: { team: MyTeam }) {
  return (
    <LoadBoundary>
      <Body team={props.team} />
    </LoadBoundary>
  );
}

function Body(props: { team: MyTeam }) {
  const { rows, more, loadMore, startChat } = useTeamThreads(props.team.teamId);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  // A second tap before the first answer must not start a second chat (state alone updates too late).
  const inFlight = useRef(false);
  async function begin() {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setProblem(null);
    let result: Awaited<ReturnType<typeof startChat>>;
    try {
      result = await startChat("New chat");
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
    if ("problem" in result) return setProblem(result.problem);
    go({ name: "job", id: result.id });
  }

  const open = (row: TeamThreadRow) => go({ name: "job", id: row.id });
  return (
    <>
      <h1 className="team-page-title">Team chats</h1>
      <p className="team-lede-inline">Chats everyone in {props.team.name} can see and join.</p>
      <div className="team-threads-new">
        <Button kind="secondary" onClick={() => void begin()} disabled={busy}>
          {busy ? "Starting…" : "New team chat"}
        </Button>
      </div>
      {problem && (
        <p className="problem" role="alert">
          {problem}
        </p>
      )}
      {rows === undefined && <p className="empty">Loading…</p>}
      {rows?.length === 0 && (
        <div className="team-empty">
          <h2 className="team-section-title">No team chats yet</h2>
          <p className="team-lede-inline">Start one and your teammates will see it here.</p>
        </div>
      )}
      {rows && rows.length > 0 && (
        <table className="team-table">
          <thead>
            <tr>
              <th scope="col">Chat</th>
              <th scope="col">Last active</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id}>
                <td className="team-threads-open">
                  <Button kind="text" onClick={() => open(row)}>
                    {row.title || "Untitled chat"}
                  </Button>
                  {row.pinned && (
                    <span className="team-threads-pin" role="img" aria-label="Pinned">
                      <TIcon name="pin" size={14} />
                    </span>
                  )}
                </td>
                <td className="team-threads-when">{whenRan(row.updatedAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {more && (
        <div className="team-threads-more">
          <Button kind="text" onClick={loadMore}>
            Show more
          </Button>
        </div>
      )}
    </>
  );
}
