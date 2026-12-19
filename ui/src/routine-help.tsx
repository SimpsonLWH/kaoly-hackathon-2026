import { TIcon } from "./glyphs";
import { PowersFrame } from "./powers-frame";
import { go } from "./router";

// How a routine's instructions are written (docs/specs/step-4-routines.md, 8.3): the five headed parts, and three patterns that cover most
// routines. Plain words; the builder in chat fills the same parts for the owner.

const PARTS = [
  ["What this routine is for", "One or two lines: the job and who it is for."],
  ["Steps", "What to look at and do, in order."],
  ["What to produce", "The shape of the result: a short summary, a list, a draft."],
  ["Edge cases", "What to do when something is missing, empty or unclear."],
  ["Never", 'A list of things it must not do, for example "never archive starred mail".'],
] as const;

const PATTERNS = [
  ["Classifier", "Looks at each new thing and sorts it: label the mail that needs a reply, flag the invoices."],
  ["Reporter", "Gathers what happened and writes it up on a schedule: a morning briefing, a Friday summary."],
  [
    "Watcher",
    "Checks on something and speaks up only when it changes: a reply that never came, a deadline getting close.",
  ],
] as const;

export function RoutineHelp() {
  return (
    <PowersFrame lit="routines">
      <div className="powers-page rd-page">
        <button type="button" className="rd-back" onClick={() => go({ name: "powers", tab: "routines" })}>
          <TIcon name="arrowRight" size={16} className="rd-back-arrow" /> All routines
        </button>
        <h1 className="rd-title">Writing a routine</h1>
        <p className="powers-help">
          You can say what you want in chat and your Pemble writes this for you. These are the parts it fills in.
        </p>
        <section className="powers-card">
          <h2>The five parts</h2>
          <ul className="powers-list">
            {PARTS.map(([title, line]) => (
              <li key={title} className="powers-list-item">
                <span>
                  <span className="row-title">{title}</span>
                  <span className="row-detail">{line}</span>
                </span>
              </li>
            ))}
          </ul>
        </section>
        <section className="powers-card">
          <h2>Three kinds that work well</h2>
          <ul className="powers-list">
            {PATTERNS.map(([title, line]) => (
              <li key={title} className="powers-list-item">
                <span>
                  <span className="row-title">{title}</span>
                  <span className="row-detail">{line}</span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </PowersFrame>
  );
}
