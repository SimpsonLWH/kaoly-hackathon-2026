import { useState } from "react";
import { useForgetRoutineMemory, useRoutineMemories } from "./data/routine-memories";
import { updatedText } from "./powers-logic";
import { Empty, errorText, Problem } from "./powers-parts";
import { Button } from "./ui";

// The routine's Memories list (docs/specs/step-4-routines.md, section 7): what it was told to remember for itself alone, each with a Forget.
// Saving one is done by saying it in the routine's thread, so this list only shows and removes.
export function RoutineMemories({ routineId }: { routineId: string }) {
  const rows = useRoutineMemories(routineId);
  const forget = useForgetRoutineMemory(routineId);
  const [busy, setBusy] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  async function remove(id: string) {
    setBusy(id);
    setProblem(null);
    try {
      await forget(id);
    } catch (err) {
      setProblem(errorText(err));
    } finally {
      setBusy(null);
    }
  }
  return (
    <section className="powers-card" aria-label="Memories">
      <h2>Memories</h2>
      <p className="powers-help">What this routine remembers for itself. Tell it in its thread to add more.</p>
      <Problem text={problem} />
      {rows === undefined ? (
        <p className="empty">Loading…</p>
      ) : rows.length === 0 ? (
        <Empty line="Nothing remembered for this routine yet." />
      ) : (
        <ul className="powers-list">
          {rows.map((m) => (
            <li key={m.id} className="powers-list-item">
              <span>
                <span className="row-title">{m.text}</span>
                <span className="row-detail">{updatedText(m.savedAt, Date.now()).replace("Updated", "Saved")}</span>
              </span>
              <Button kind="glass" disabled={busy === m.id} onClick={() => void remove(m.id)}>
                Forget
              </Button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
