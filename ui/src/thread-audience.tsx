import { useMutation, useQueries } from "./backend/react";
import { useMemo, useState } from "react";
import { api } from "./backend/api";
import { groupLine, useGroup } from "./group-chat";
import { plainError } from "./request";
import { Switch } from "./settings-parts";
import { openThreadDetails } from "./thread-panel";
import { Button } from "./ui";
import "./thread-audience.css";

// "Who can see this chat": one quiet line under the chat header. The owner of a chat can change it. People and teams are picked from the
// owner's own teams; a change stops anything running and the new readers see what is said from the next message on.

export interface Reader {
  id: string;
  kind: "user" | "team";
  name: string;
  isYou: boolean;
  isOwner: boolean;
}
interface AudienceView {
  readers: Reader[];
  version: number;
  canChange: boolean;
}
interface MyTeam {
  teamId: string;
  name: string;
}
interface Member {
  userId: string;
  name: string | null;
  email: string | null;
}

const MY_TEAMS = { teams: { query: api.teams.listMine, args: {} } };

/** "Only you", "You and Priya", "You, Priya and Sales". Names only, you first. */
export function audienceLine(readers: Reader[]): string {
  const others = readers.filter((r) => !r.isYou).map((r) => r.name);
  const names = ["You", ...others];
  if (names.length === 1) return "Only you can see this chat";
  const last = names[names.length - 1];
  return `${names.slice(0, -1).join(", ")} and ${last} can see this chat`;
}

export function ThreadAudience(props: { threadId: string }) {
  const asked = useMemo(
    () => ({ audience: { query: api.threads.audience, args: { threadId: props.threadId } } }),
    [props.threadId],
  );
  const found = useQueries(asked) as Record<string, AudienceView | Error | undefined>;
  const view = found.audience;
  const [editing, setEditing] = useState(false);
  const group = useGroup(props.threadId);
  if (!view || view instanceof Error) return null;
  return (
    <div className="thread-audience">
      <p className="thread-audience-line">
        <span>{group ? groupLine(view.readers, group) : audienceLine(view.readers)}</span>
        {group && (
          <Button kind="text" onClick={() => openThreadDetails("people")}>
            People
          </Button>
        )}
        {view.canChange && !editing && (
          <Button kind="text" onClick={() => setEditing(true)}>
            Change
          </Button>
        )}
      </p>
      {editing && <AudienceEditor threadId={props.threadId} view={view} onClose={() => setEditing(false)} />}
    </div>
  );
}

function AudienceEditor(props: { threadId: string; view: AudienceView; onClose: () => void }) {
  const setAudience = useMutation(api.threads.setAudience);
  const mine = useQueries(MY_TEAMS) as Record<string, MyTeam[] | Error | undefined>;
  const teams = Array.isArray(mine.teams) ? mine.teams : undefined;
  const queries = useMemo(
    () =>
      Object.fromEntries(
        (teams ?? []).map((t) => [t.teamId, { query: api.teams.members, args: { teamId: t.teamId } }]),
      ),
    [teams],
  );
  const membersByTeam = useQueries(queries) as Record<string, Member[] | Error | undefined>;
  // Each reader carries its id, so what is on now is matched by id.
  const onIds = new Set(props.view.readers.filter((r) => !r.isOwner).map((r) => `${r.kind}:${r.id}`));
  const people = useMemo(() => {
    const seen = new Map<string, Member>();
    for (const list of Object.values(membersByTeam))
      if (Array.isArray(list)) for (const m of list) if (!m.userId || !seen.has(m.userId)) seen.set(m.userId, m);
    const myId = props.view.readers.find((r) => r.isYou)?.id;
    return [...seen.values()].filter((m) => m.name && m.userId !== myId);
  }, [membersByTeam, props.view.readers]);
  // Save waits until every team's people have loaded, or it would send an empty list and drop the current readers.
  const loaded = !!teams && teams.every((t) => Array.isArray(membersByTeam[t.teamId]));
  // Readers who are in no team list (someone who left every team they shared with you) cannot be sent back, so they are shown and Save is held.
  const listed = new Set(people.map((m) => m.userId));
  const unmatched = props.view.readers.filter((r) => r.kind === "user" && !r.isOwner && !r.isYou && !listed.has(r.id));
  // Such a reader cannot be kept (the server only accepts people you share a team with), so Save waits until each is removed here.
  const [removed, setRemoved] = useState<Set<string>>(new Set());
  const stuck = unmatched.filter((r) => !removed.has(r.id));
  const [pickedPeople, setPickedPeople] = useState<Set<string> | null>(null);
  const [pickedTeams, setPickedTeams] = useState<Set<string> | null>(null);
  const [problem, setProblem] = useState("");
  const [busy, setBusy] = useState(false);
  if (!teams) return <p className="empty">Loading…</p>;
  const personOn = (m: Member) => (pickedPeople ? pickedPeople.has(m.userId) : onIds.has(`user:${m.userId}`));
  const teamOn = (t: MyTeam) => (pickedTeams ? pickedTeams.has(t.teamId) : onIds.has(`team:${t.teamId}`));
  // What is on now, from the full reader list rather than from whichever teams have loaded so far.
  const currentOf = (kind: "user" | "team") =>
    props.view.readers.filter((r) => r.kind === kind && !r.isOwner).map((r) => r.id);
  const flip = (set: Set<string> | null, base: string[], id: string) => {
    const next = new Set(set ?? base);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    return next;
  };
  const save = async () => {
    setBusy(true);
    setProblem("");
    try {
      await setAudience({
        threadId: props.threadId,
        people: people.filter((m) => personOn(m)).map((m) => m.userId) as never,
        teams: teams.filter((t) => teamOn(t)).map((t) => t.teamId) as never,
      });
      props.onClose();
    } catch (err) {
      setProblem(plainError(err, "That didn't save. Try again."));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="thread-audience-editor">
      <p className="thread-audience-note">
        Pick who else can see this chat. Anything running stops, and they see what is said from your next message on.
      </p>
      {teams.length === 0 && <p className="empty">You are not on a team yet.</p>}
      {teams.map((t) => (
        <div className="thread-audience-row" key={t.teamId}>
          <span>{t.name}</span>
          <Switch
            label={`Let everyone on ${t.name} see this chat`}
            on={teamOn(t)}
            disabled={!loaded}
            onChange={() => setPickedTeams(flip(pickedTeams, currentOf("team"), t.teamId))}
          />
        </div>
      ))}
      {people.map((m) => (
        <div className="thread-audience-row" key={m.userId}>
          <span>{m.name}</span>
          <Switch
            label={`Let ${m.name} see this chat`}
            on={personOn(m)}
            disabled={!loaded}
            onChange={() => setPickedPeople(flip(pickedPeople, currentOf("user"), m.userId))}
          />
        </div>
      ))}
      {loaded &&
        unmatched.map((r) => (
          <div className="thread-audience-row" key={`gone-${r.id}`}>
            <span>{r.name}</span>
            {removed.has(r.id) ? (
              <span className="thread-audience-note">Will be removed</span>
            ) : (
              <Button kind="text" onClick={() => setRemoved(new Set(removed).add(r.id))}>
                Remove
              </Button>
            )}
          </div>
        ))}
      {!loaded && <p className="empty">Loading…</p>}
      {problem && <p className="problem-line">{problem}</p>}
      <div className="thread-audience-actions">
        <Button kind="text" onClick={props.onClose} disabled={busy}>
          Cancel
        </Button>
        <Button kind="glass" onClick={() => void save()} disabled={busy || !loaded || stuck.length > 0}>
          Save
        </Button>
      </div>
    </div>
  );
}
