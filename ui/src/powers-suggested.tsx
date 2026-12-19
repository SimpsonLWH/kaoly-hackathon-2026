import { useState } from "react";
import { useForYouActions, useSuggestedRoutines } from "./data/foryou";
import { toast } from "./dialogs";
import { TIcon } from "./glyphs";
import { routineGlyph } from "./powers-glyph";
import { errorText } from "./powers-parts";
import { go } from "./router";
import { Button } from "./ui";

// The Routines page's Suggested list (row 11.67; docs/specs/for-you.md). These are the For you feed's routine suggestions, so setting
// one up is the same call as on For you (it opens the builder thread, and nothing is saved until the owner says yes there), and
// "Not now" is the same dismissal. The group shows only while there is something to suggest.
export function SuggestedRoutines({ card = false }: { card?: boolean }) {
  const { list, hide, unhide } = useSuggestedRoutines();
  const actions = useForYouActions();
  const [busy, setBusy] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  if (!list || list.length === 0) return null;

  const setUp = async (id: string) => {
    setBusy(id);
    setProblem(null);
    try {
      const next = await actions.act(id);
      if (next.type !== "thread") {
        // Anything but a builder thread is not setting a routine up: say so, and leave the suggestion where it is.
        setProblem("That suggestion couldn't be set up. Try again in a moment.");
        return;
      }
      hide(id);
      go({ name: "job", id: next.threadId });
    } catch (err) {
      toast(errorText(err));
    } finally {
      setBusy(null);
    }
  };
  const notNow = (id: string) => {
    hide(id);
    void actions.dismiss(id).catch((err: unknown) => {
      unhide(id);
      toast(errorText(err));
    });
  };

  return (
    <section className="pw-group" aria-label="Suggested routines">
      <div className="pw-group-head">
        <h2>Suggested</h2>
        <p className="pw-lede">
          Routines Pemblo thinks would help, from how you work. Nothing starts until you say yes.
        </p>
      </div>
      {problem && (
        <p className="pw-none" role="alert">
          {problem}
        </p>
      )}
      <ul className={card ? "pw-cards" : "pw-rows"}>
        {list.map((s) => {
          const glyph = routineGlyph({ id: s.id, name: s.title });
          return (
            <li key={s.id} className={card ? "pw-card" : "pw-row"}>
              <span className="pw-tile" style={{ background: glyph.color }} aria-hidden="true">
                <TIcon name={glyph.icon} size={20} stroke={1.9} />
              </span>
              <div className="pw-row-main">
                <span className="pw-row-title">{s.title}</span>
                <span className="pw-row-desc">{s.reason}</span>
              </div>
              <div className="pw-row-end">
                <Button kind="text" disabled={busy === s.id} onClick={() => notNow(s.id)}>
                  Not now
                </Button>
                <Button kind="primary" disabled={busy === s.id} onClick={() => void setUp(s.id)}>
                  Set up
                </Button>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
