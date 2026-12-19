import { useState } from "react";
import type { Id } from "./backend/data-model";
import {
  isChanged,
  type TeamRoutineRow,
  useTeamRoutine,
  useTeamRoutineActions,
  useTeamRoutines,
} from "./data/team-routines";
import { askConfirm } from "./dialogs";
import { errorText, Group, RemoveButton, Row, Switch } from "./settings-parts";
import { Button } from "./ui";

// A team's routines (convex/teamRoutines.ts): the templates members can add to their own routines. A member makes and edits them; an admin
// lets members add one and offers it to new people. Nothing here runs: a routine runs only once someone adds it, as their own.

interface Can {
  create: boolean;
  edit: boolean;
  share: boolean;
  auto: boolean;
}

type Open = { kind: "new" } | { kind: "edit"; routineId: Id<"teamRoutines"> } | null;

export function TeamRoutinesGroup(props: { teamId: Id<"teams">; can: (ability: string) => boolean }) {
  const routines = useTeamRoutines(props.teamId);
  const actions = useTeamRoutineActions();
  const [open, setOpen] = useState<Open>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const can: Can = {
    create: props.can("team_routine.create"),
    edit: props.can("team_routine.edit"),
    share: props.can("team_routine.share"),
    auto: props.can("installable_routine.set_auto_install"),
  };
  async function run(go: () => Promise<unknown>) {
    setProblem(null);
    try {
      await go();
    } catch (err) {
      setProblem(errorText(err));
    }
  }
  async function remove(r: TeamRoutineRow) {
    const ok = await askConfirm({
      title: "Delete this routine?",
      body: r.installable
        ? "People who added it keep their own copy, but it is switched off."
        : "It is gone for the team.",
      confirmLabel: "Delete",
      danger: true,
    });
    if (ok) await run(() => actions.remove(r.routineId));
  }
  return (
    <Group
      title="Team routines"
      foot="A routine here is a starting point. Nothing runs from it. When a person adds it, they get their own copy, switched off, that runs as their own AI employee."
    >
      {routines === undefined && <p className="empty">Loading…</p>}
      {routines?.length === 0 && <p className="empty">No routines yet. Write one the whole team can add.</p>}
      {routines?.map((r) => (
        <div key={r.routineId} className="team-routine" data-row={`team-routine-${r.routineId}`}>
          <div className="team-member-head">
            <div className="settings-row-text">
              <span className="settings-label">{r.name}</span>
              {r.description && <span className="row-detail">{r.description}</span>}
            </div>
            {can.edit && (
              <Button kind="text" onClick={() => setOpen({ kind: "edit", routineId: r.routineId })}>
                Edit
              </Button>
            )}
            {can.edit && <RemoveButton label={`Delete ${r.name}`} onClick={() => void remove(r)} />}
          </div>
          {open?.kind === "edit" && open.routineId === r.routineId && (
            <Editor teamId={props.teamId} routineId={r.routineId} onDone={() => setOpen(null)} />
          )}
          {can.share && (
            <Row label="Members can add it" detail="It shows up for them in For you.">
              <Switch
                on={r.installable}
                label={`Members can add ${r.name}`}
                onChange={(on) => void run(() => actions.setInstallable(r.routineId, on))}
              />
            </Row>
          )}
          {can.share && can.auto && r.installable && (
            <Row label="Offer to new members" detail="Offered when they join. Never switched on for them.">
              <Switch
                on={r.autoInstall}
                label={`Offer ${r.name} to new members`}
                onChange={(on) => void run(() => actions.setAutoInstall(r.routineId, on))}
              />
            </Row>
          )}
        </div>
      ))}
      {can.create &&
        (open?.kind === "new" ? (
          <Editor teamId={props.teamId} routineId={null} onDone={() => setOpen(null)} />
        ) : (
          <Row label="Add a routine">
            <Button kind="glass" onClick={() => setOpen({ kind: "new" })}>
              Add
            </Button>
          </Row>
        ))}
      {problem && (
        <p className="problem" role="alert">
          {problem}
        </p>
      )}
    </Group>
  );
}

// The form for a new routine, or for one being edited (loaded first, so the words start as they are saved).
function Editor(props: { teamId: Id<"teams">; routineId: Id<"teamRoutines"> | null; onDone: () => void }) {
  const current = useTeamRoutine(props.routineId);
  if (props.routineId !== null && current === undefined) return <p className="empty">Loading…</p>;
  return <EditorForm {...props} start={current} />;
}

function EditorForm(props: {
  teamId: Id<"teams">;
  routineId: Id<"teamRoutines"> | null;
  start: { name: string; description: string; instructions: string; version: number } | undefined;
  onDone: () => void;
}) {
  const actions = useTeamRoutineActions();
  const [name, setName] = useState(props.start?.name ?? "");
  const [description, setDescription] = useState(props.start?.description ?? "");
  const [instructions, setInstructions] = useState(props.start?.instructions ?? "");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [stale, setStale] = useState(false);
  async function save() {
    setBusy(true);
    setProblem(null);
    try {
      const fields = { name: name.trim(), description: description.trim(), instructions: instructions.trim() };
      if (props.routineId === null || props.start === undefined)
        await actions.create(props.teamId, fields.name, fields.description, fields.instructions);
      else await actions.edit(props.routineId, props.start.version, fields);
      props.onDone();
    } catch (err) {
      if (isChanged(err)) setStale(true);
      else setProblem(errorText(err));
    } finally {
      setBusy(false);
    }
  }
  const ready = name.trim() !== "" && description.trim() !== "" && instructions.trim() !== "";
  return (
    <form
      className="email-form team-routine-form"
      aria-label={props.routineId ? "Edit the routine" : "Add a routine"}
      onSubmit={(e) => {
        e.preventDefault();
        if (ready && !busy && !stale) void save();
      }}
    >
      <input
        aria-label="Name"
        placeholder="Name"
        maxLength={80}
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
      <input
        aria-label="What it is for"
        placeholder="What it is for, in a line"
        maxLength={200}
        value={description}
        onChange={(e) => setDescription(e.target.value)}
      />
      <textarea
        aria-label="What it should do"
        placeholder="What it should do, in your own words"
        rows={5}
        value={instructions}
        onChange={(e) => setInstructions(e.target.value)}
      />
      {stale && (
        <p className="problem" role="alert">
          Someone saved a newer version while you were editing. Close this and open it again to see theirs.
        </p>
      )}
      {problem && (
        <p className="problem" role="alert">
          {problem}
        </p>
      )}
      <div className="team-routine-actions">
        <Button kind="glass" type="submit" disabled={!ready || busy || stale}>
          Save
        </Button>
        <Button kind="text" onClick={props.onDone}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
