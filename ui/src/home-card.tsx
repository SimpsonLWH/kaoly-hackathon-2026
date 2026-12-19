import { useState } from "react";
import { useForYouActions } from "./data/foryou";
import { type HomeCardData, type HomeRow, useHomeCard } from "./data/home";
import { TIcon } from "./glyphs";
import { plainError } from "./request";
import { go } from "./router";
import "./home-card.css";

// The day's card on Home: what AI employee can take off the owner's plate today, from the live For you list. A row starts the task or sets up
// the routine (the same action as on For you); "More ideas" opens For you. The first row carries its one reason line.

const dayWords = (at: number) =>
  new Date(at).toLocaleDateString([], { weekday: "long", month: "long", day: "numeric" });

export function HomeCard({
  card,
  onStart,
  busy = null,
  problem = null,
}: {
  card: HomeCardData;
  onStart: (row: HomeRow) => void;
  busy?: string | null;
  problem?: string | null;
}) {
  // The repair quote is the main path, so it shows as one primary button above the other rows.
  const primary = card.rows.find((row) => row.id === "home_bakery");
  const rest = card.rows.filter((row) => row !== primary);
  return (
    <section className="home-card" aria-label="Today">
      {primary && (
        <div className="home-card-primary">
          <button type="button" className="button button-primary home-card-cta" disabled={busy !== null} onClick={() => onStart(primary)}>
            {busy === primary.id ? "Tom is drafting…" : "Log a customer call"}
          </button>
          {primary.reason && <span className="home-card-reason">{primary.reason}</span>}
        </div>
      )}
      <div className="home-card-date">{dayWords(card.claimedAt)}</div>
      {!card.briefOn && (
        <p className="home-card-line">
          <button
            type="button"
            className="home-card-link"
            onClick={() => go({ name: "settings", section: "briefings" })}
          >
            Turn on your morning brief
          </button>{" "}
          for a note like this every day.
        </p>
      )}
      {rest.length > 0 && (
        <>
          <h2 className="home-card-head">What I can take off your plate today</h2>
          <ul className="home-card-rows">
            {rest.map((row, i) => (
              <li key={row.id}>
                <button type="button" className="home-card-row" disabled={busy !== null} onClick={() => onStart(row)}>
                  <span className="home-card-icon" aria-hidden="true">
                    <TIcon name={row.kind === "routine" ? "loop" : "pencil"} size={16} />
                  </span>
                  <span className="home-card-text">
                    <span className="home-card-title">{row.title}</span>
                    {i === 0 && !primary && row.reason && <span className="home-card-reason">{row.reason}</span>}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
      {problem && (
        <p className="home-card-problem" role="alert">
          {problem}
        </p>
      )}
    </section>
  );
}

/** The card for today, or nothing while it is loading or not switched on. */
export function HomeDaily() {
  const card = useHomeCard();
  const actions = useForYouActions();
  const [busy, setBusy] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  // Nothing offered and nothing to turn on: no card at all.
  if (!card || (card.rows.length === 0 && card.briefOn)) return null;
  const start = async (row: HomeRow) => {
    setBusy(row.id);
    setProblem(null);
    try {
      const next = await actions.act(row.id);
      if (next.type === "thread") go({ name: "job", id: next.threadId });
      else if (next.type === "settings") go({ name: "settings", section: next.section });
      else setProblem("That didn't start. Try again.");
    } catch (e) {
      setProblem(plainError(e));
    } finally {
      setBusy(null);
    }
  };
  return <HomeCard card={card} onStart={(r) => void start(r)} busy={busy} problem={problem} />;
}
