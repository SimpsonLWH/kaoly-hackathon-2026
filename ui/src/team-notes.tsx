import { useState } from "react";
import type { Id } from "./backend/data-model";
import { friendlyDate } from "./content-helpers";
import { useTeamNoteActions, useTeamNotes } from "./data/teams";
import { askConfirm } from "./dialogs";
import { errorText, Group, RemoveButton } from "./settings-parts";
import { Button } from "./ui";

// What the team knows (convex/teamMemory.ts): the notes every member can read, newest first. A member adds one in their name;
// the person who put it there, or an owner or admin, can take it back. Personal things only get here when their owner shares them.

export function TeamNotesGroup(props: { teamId: Id<"teams"> }) {
  const notes = useTeamNotes(props.teamId);
  const actions = useTeamNoteActions();
  const [text, setText] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  async function run(go: () => Promise<unknown>) {
    setProblem(null);
    try {
      await go();
    } catch (err) {
      setProblem(errorText(err));
    }
  }
  async function takeOff(id: Id<"claims">) {
    const ok = await askConfirm({
      title: "Take this off?",
      body: "The team stops seeing it, and your AI employees stop using it.",
      confirmLabel: "Take off",
      danger: true,
    });
    if (ok) await run(() => actions.withdraw(id));
  }
  return (
    <Group
      title="What the team knows"
      foot="Everyone on the team can read these, and your AI employee uses them when it helps you. Work things only."
    >
      {notes === undefined && <p className="empty">Loading…</p>}
      {notes?.length === 0 && <p className="empty">Nothing yet. Add what everyone should know.</p>}
      {notes?.map((n) => (
        <div className="team-member" key={n.id}>
          <div className="team-member-head">
            <div className="settings-row-text">
              <span className="settings-label">{n.text}</span>
              <span className="row-detail">
                {[n.by?.name ? `Added by ${n.by.name}` : null, n.shared ? "Shared from their own story" : null]
                  .filter(Boolean)
                  .join(" · ") || friendlyDate(n.at)}
              </span>
            </div>
            {n.canRemove && <RemoveButton label="Take this off" onClick={() => void takeOff(n.id)} />}
          </div>
        </div>
      ))}
      <form
        className="email-form team-invite"
        aria-label="Add to what the team knows"
        onSubmit={(e) => {
          e.preventDefault();
          if (!text.trim()) return;
          void run(async () => {
            await actions.add(props.teamId, text.trim());
            setText("");
          });
        }}
      >
        <input
          aria-label="What the team should know"
          placeholder="Add a note for the team"
          maxLength={500}
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <Button kind="glass" type="submit" disabled={!text.trim()}>
          Add
        </Button>
      </form>
      {problem && (
        <p className="problem" role="alert">
          {problem}
        </p>
      )}
    </Group>
  );
}
