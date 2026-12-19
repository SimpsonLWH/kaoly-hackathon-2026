import { AnimatePresence, motion } from "motion/react";
import { useId, useState } from "react";
import { useThreadData } from "./data/thread-source";
import { TIcon } from "./glyphs";
import { FADE } from "./motion";
import { Inert } from "./needs-go";
import { answersReady, OTHER_MAX, type Pick, type QuestionCardData } from "./questions-model";
import "./needs-go.css";

// A question Split asks you, above the composer: its choices, and "Something else…" for your own words. Everything shown
// is the question's own text, drawn inert (a hidden character is a visible mark), and the answer goes back through
// userInputs.answer, once per press.

const OTHER = "other";

export function QuestionCard({
  card,
  agent,
  busy,
  onAnswer,
}: {
  card: QuestionCardData;
  agent: string;
  busy: boolean;
  onAnswer: (picks: Pick[]) => void;
}) {
  // Per question: a chosen number, or "other" with the words typed so far.
  const uid = useId();
  const [chosen, setChosen] = useState<(number | typeof OTHER | null)[]>(() => card.questions.map(() => null));
  const [words, setWords] = useState<string[]>(() => card.questions.map(() => ""));
  const picks = chosen.map((c, i): Pick | null =>
    c === null ? null : c === OTHER ? { other: words[i] ?? "" } : { choice: c },
  );
  const ready = answersReady(picks, card.questions.length);
  const choose = (i: number, value: number | typeof OTHER) =>
    setChosen((cur) => cur.map((c, j) => (j === i ? value : c)));
  return (
    <motion.section className="needs-go ask-card" aria-label={`${agent} has a question`} {...FADE}>
      <header className="needs-go-head">
        <span className="needs-go-kicker">
          <TIcon name="chevronDown" size={14} />
          {`${agent} has a question`}
        </span>
      </header>
      {card.questions.map((q, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: the questions never reorder; position is the identity.
        <fieldset key={i} className="ask-question">
          <legend className="needs-go-question" id={`${uid}-q${i}`}>
            <Inert text={q.text} newlines="plain" />
          </legend>
          <div className="ask-choices">
            {q.choices.map((c, k) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: the choices never reorder; position is the identity.
              <label key={k} className="needs-go-option ask-choice">
                <input
                  type="radio"
                  name={`${uid}-${i}`}
                  checked={chosen[i] === k + 1}
                  disabled={busy}
                  onChange={() => choose(i, k + 1)}
                />
                <span className="ask-choice-label">
                  <Inert text={c.label} newlines="plain" />
                </span>
                {c.detail && (
                  <span className="ask-choice-detail">
                    <Inert text={c.detail} newlines="plain" />
                  </span>
                )}
              </label>
            ))}
            <label className="needs-go-option ask-choice">
              <input
                type="radio"
                name={`${uid}-${i}`}
                checked={chosen[i] === OTHER}
                disabled={busy}
                onChange={() => choose(i, OTHER)}
              />
              <span className="ask-choice-label">Something else…</span>
            </label>
          </div>
          {chosen[i] === OTHER && (
            <textarea
              className="ask-other"
              aria-labelledby={`${uid}-q${i}`}
              maxLength={OTHER_MAX}
              rows={2}
              disabled={busy}
              // biome-ignore lint/a11y/noAutofocus: opening "Something else" is the person's own press, and typing is the next step
              autoFocus
              value={words[i] ?? ""}
              onChange={(e) => setWords((cur) => cur.map((w, j) => (j === i ? e.target.value : w)))}
            />
          )}
        </fieldset>
      ))}
      <div className="needs-go-options" role="group" aria-label="Send your answer">
        <button
          type="button"
          className="needs-go-option primary"
          disabled={!ready || busy}
          onClick={() => onAnswer(picks as Pick[])}
        >
          {busy ? "…" : "Answer"}
        </button>
      </div>
    </motion.section>
  );
}

/** The questions for one thread, oldest first. */
export function ThreadQuestions({ agent, threadId }: { agent: string; threadId: string }) {
  const { useThreadQuestions, actions } = useThreadData();
  const { cards, unreadable } = useThreadQuestions(threadId);
  const [busy, setBusy] = useState<ReadonlySet<string>>(new Set());
  const answer = async (card: QuestionCardData, picks: Pick[]) => {
    setBusy((b) => new Set(b).add(card.id));
    // A failure shows on the app's one problem line (data/actions.ts) and the card opens up again. On success the card
    // stays shut until the question leaves the list, so a second press can't land in the gap.
    const ok = await actions.answerQuestion(card.id, picks);
    if (!ok) {
      setBusy((b) => {
        const next = new Set(b);
        next.delete(card.id);
        return next;
      });
    }
  };
  return (
    <AnimatePresence initial={false}>
      {unreadable > 0 && (
        <motion.p key="unreadable" className="needs-go-reason" {...FADE}>
          Your AI employee asked something this page can't show.
        </motion.p>
      )}
      {cards.map((card) => (
        <QuestionCard
          key={card.id}
          card={card}
          agent={agent}
          busy={busy.has(card.id)}
          onAnswer={(picks) => void answer(card, picks)}
        />
      ))}
    </AnimatePresence>
  );
}
