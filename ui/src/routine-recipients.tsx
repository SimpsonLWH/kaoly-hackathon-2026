import { useState } from "react";
import type { Id } from "./backend/data-model";
import { type Recipient, useRecipientActions, useRecipients, useRecipientsAvailable } from "./data/team-routines";
import { type MyTeam, useMyTeams, useMyUserId, useTeamView } from "./data/teams";
import { errorText, Problem, Switch } from "./powers-parts";
import { Button } from "./ui";

// Who else gets a routine's result (convex/routineRecipients.ts): teammates the owner names. Each result still comes to the owner as a card
// first; "Send without asking" lets this one routine's results go to this one person, and stops covering results the moment the routine's
// instructions change. Hidden until the backend switch is on for the person.

export function RoutineRecipients({ routineId }: { routineId: Id<"routines"> }) {
  const available = useRecipientsAvailable();
  if (!available) return null;
  return <Section routineId={routineId} />;
}

function Section({ routineId }: { routineId: Id<"routines"> }) {
  const rows = useRecipients(routineId);
  const actions = useRecipientActions();
  const teams = useMyTeams();
  const [adding, setAdding] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  async function run(key: string, go: () => Promise<unknown>) {
    setBusy(key);
    setProblem(null);
    try {
      await go();
    } catch (err) {
      setProblem(errorText(err));
    } finally {
      setBusy(null);
    }
  }
  const named = new Set((rows ?? []).map((r) => r.name));
  return (
    <section className="powers-card" aria-label="Also sent to">
      <div className="powers-section-head">
        <h2>Also sent to</h2>
        {teams && teams.length > 0 && (
          <Button kind="glass" onClick={() => setAdding(!adding)}>
            {adding ? "Done" : "Add a person"}
          </Button>
        )}
      </div>
      <p className="powers-help">
        You see each result first and say yes before it goes. They get the summary only, nothing from your accounts.
      </p>
      {rows === undefined && <p className="empty">Loading…</p>}
      {rows?.length === 0 && <p className="powers-help">Nobody yet. The result stays with you.</p>}
      <ul className="powers-list">
        {rows?.map((r) => (
          <Person key={r._id} row={r} busy={busy === r._id} run={run} actions={actions} />
        ))}
      </ul>
      {adding &&
        teams?.map((team) => (
          <TeamPeople
            key={team.teamId}
            team={team}
            already={named}
            busy={busy}
            onAdd={(userId) => void run(`add-${userId}`, () => actions.add(routineId, userId, team.teamId))}
          />
        ))}
      <Problem text={problem} />
    </section>
  );
}

function Person(props: {
  row: Recipient;
  busy: boolean;
  run: (key: string, go: () => Promise<unknown>) => Promise<void>;
  actions: ReturnType<typeof useRecipientActions>;
}) {
  const { row, actions } = props;
  return (
    <li className="powers-list-item">
      <div className="powers-tool">
        <span>
          <span className="row-title">{row.name}</span>
          {row.standing === "again" && (
            <span className="row-detail">The routine changed, so the next result asks you again.</span>
          )}
        </span>
        <Button
          kind="text"
          disabled={props.busy}
          onClick={() => void props.run(row._id, () => actions.remove(row._id))}
        >
          Remove
        </Button>
      </div>
      <div className="powers-tool">
        <span>Send without asking</span>
        <Switch
          on={row.standing === "on"}
          disabled={props.busy}
          label={`Send results to ${row.name} without asking`}
          onChange={(on) => void props.run(row._id, () => actions.setStanding(row._id, on))}
        />
      </div>
      {row.standing === "on" && <p className="row-detail">{row.standingText}</p>}
    </li>
  );
}

function TeamPeople(props: {
  team: MyTeam;
  already: ReadonlySet<string>;
  busy: string | null;
  onAdd: (userId: Id<"users">) => void;
}) {
  const { members } = useTeamView(props.team.teamId);
  const me = useMyUserId();
  const people = (members ?? []).filter((m) => m.userId !== me);
  return (
    <div className="powers-field" role="group" aria-label={`People in ${props.team.name}`}>
      <span>{props.team.name}</span>
      {people.length === 0 && <p className="powers-help">No one else is here yet.</p>}
      {people.map((m) => {
        const who = m.name ?? m.email ?? "Someone";
        const added = props.already.has(who);
        return (
          <div key={m.userId} className="powers-tool">
            <span>{who}</span>
            <Button
              kind="glass"
              disabled={added || props.busy === `add-${m.userId}`}
              onClick={() => props.onAdd(m.userId)}
            >
              {added ? "Added" : "Add"}
            </Button>
          </div>
        );
      })}
    </div>
  );
}
