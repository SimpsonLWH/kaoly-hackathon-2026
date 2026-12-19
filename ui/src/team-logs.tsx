import { useState } from "react";
import { friendlyDate } from "./content-helpers";
import type { MyTeam } from "./data/teams";
import { useTeamAudit, useTeamView } from "./data/teams";
import { LoadBoundary } from "./load-boundary";
import { knownToolLabel } from "./powers-logic";
import { activityLine } from "./team-joining";
import { Button } from "./ui";

// The Team logs page: every line of this visitor's Brévane feed (/api/feed), newest first.

export function TeamLogs(props: { team: MyTeam }) {
  return (
    <LoadBoundary>
      <Body team={props.team} />
    </LoadBoundary>
  );
}

// The kinds of line the trail holds, in the words the team sees; choosing one asks the server for just those lines.
const KINDS: [string, string][] = [
  ["request_received", "Requests received"],
  ["record_created", "Records created"],
  ["data_consulted", "Data consulted"],
  ["missing_info", "Missing details"],
  ["chase_sent", "Chasers sent"],
  ["reply_attached", "Replies attached"],
  ["draft_ready", "Drafts ready"],
  ["approved", "Approvals"],
  ["rejected", "Rejections"],
  ["sent", "Sent"],
  ["accepted", "Accepted jobs"],
  ["booked", "Bookings"],
  ["invoice_drafted", "Invoices drafted"],
  ["reminder_drafted", "Reminders drafted"],
  ["handoff", "Handoffs"],
  ["hired", "Hires"],
  ["note", "Notes"],
];

const DAY_MS = 86_400_000;
// A date box gives "2026-11-10"; the window runs from the start of that day, and to the end of its day.
const startOf = (day: string) => (day ? new Date(`${day}T00:00:00`).getTime() : undefined);
const endOf = (day: string) => (day ? new Date(`${day}T00:00:00`).getTime() + DAY_MS : undefined);

function Body(props: { team: MyTeam }) {
  const { teamId } = props.team;
  const { details } = useTeamView(teamId);
  const allowed = details?.abilities.includes("audit_log.read") ?? false;
  const [kind, setKind] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const { items, more, loadMore } = useTeamAudit(teamId, allowed, {
    ...(kind ? { kind } : {}),
    ...(startOf(from) !== undefined ? { from: startOf(from) as number } : {}),
    ...(endOf(to) !== undefined ? { to: endOf(to) as number } : {}),
  });
  const filtered = kind !== "" || from !== "" || to !== "";
  return (
    <>
      <h1 className="team-page-title">Team logs</h1>
      <p className="team-lede-inline">What has happened in {props.team.name}.</p>
      {details && !allowed && <p className="empty">Only people the team has allowed can see the logs.</p>}
      {allowed && (
        <div className="team-filters">
          <label className="content-label">
            What happened
            <select className="content-select" value={kind} onChange={(e) => setKind(e.target.value)}>
              <option value="">Everything</option>
              {KINDS.map(([id, label]) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label className="content-label">
            From
            <input
              className="content-select"
              type="date"
              value={from}
              max={to || undefined}
              onChange={(e) => setFrom(e.target.value)}
            />
          </label>
          <label className="content-label">
            To
            <input
              className="content-select"
              type="date"
              value={to}
              min={from || undefined}
              onChange={(e) => setTo(e.target.value)}
            />
          </label>
          {filtered && (
            <Button
              kind="text"
              onClick={() => {
                setKind("");
                setFrom("");
                setTo("");
              }}
            >
              Clear
            </Button>
          )}
        </div>
      )}
      {allowed && items === undefined && <p className="empty">Loading…</p>}
      {allowed && items?.length === 0 && (
        <div className="team-empty">
          <h2 className="team-section-title">{filtered ? "Nothing matches" : "No logs yet"}</h2>
          <p className="team-lede-inline">
            {filtered
              ? "Nothing in the trail fits that. Try a wider window or another kind."
              : "When an AI employee or a person acts, it will appear here."}
          </p>
        </div>
      )}
      {allowed && items && items.length > 0 && (
        <table className="team-table">
          <thead>
            <tr>
              <th scope="col">What happened</th>
              <th scope="col">When</th>
            </tr>
          </thead>
          <tbody>
            {items.map((i) => {
              const plain = i.detail ? knownToolLabel(i.detail) : null;
              return (
                <tr key={i.id}>
                  <td>
                    {activityLine(i)}
                    {plain ? <span className="row-detail"> · {plain}</span> : null}
                  </td>
                  <td>{friendlyDate(i.at)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
      {more && (
        <Button kind="glass" onClick={loadMore}>
          Show more
        </Button>
      )}
    </>
  );
}
