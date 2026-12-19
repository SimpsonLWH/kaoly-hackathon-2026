import type { ReactNode } from "react";
import { HelperList } from "./helpers-strip";
import { HELPER_ROWS, MORNING_CARDS, PIP } from "./landing-data";
import { ApprovalCard } from "./needs-go";
import { Composer } from "./ui";
import "./frame.css";
import "./composer.css";
import "./needs-go.css";
import "./helpers-strip.css";
import "./shell-menus.css";

// The app's own components, rendered with the mock data in landing-data.ts. They are not restyled here: the rail, the approval
// card, the helper list and the composer are the same modules the app mounts. The chat bubbles are not (see landing.css): the
// app's message bubble lives inside its thread screen, which needs the live backend to mount.

const noop = () => undefined;

/**
 * The app's frame. Its rail is not mounted here: the rail reads the live inbox, which needs the backend, and the landing page
 * has none. Everything inside the frame is the app's own components.
 */
export function AppFrame({ children }: { children: ReactNode }) {
  return (
    <div className="lp-frame" data-ui>
      <div className="stage">{children}</div>
    </div>
  );
}

/** The three cards waiting on Ash's go this morning. Approve and Reject do nothing on the landing page. */
export function ApprovalStack() {
  return (
    <div data-ui>
      {MORNING_CARDS.map((card) => (
        <ApprovalCard key={card._id} card={card} agent={PIP.name} busy={null} onDecide={noop} />
      ))}
    </div>
  );
}

/** The helpers Pip called in, as the app lists them above the composer. */
export function Helpers() {
  return (
    <div data-ui>
      <HelperList rows={HELPER_ROWS} now={HELPER_ROWS[0]?.startedAt ?? 0} slug={PIP.slug} />
    </div>
  );
}

/** The composer, the app's own box. Sending does nothing here. */
export function ComposerBox({ placeholder }: { placeholder: string }) {
  return (
    <div data-ui>
      <Composer modes placeholder={placeholder} accent={PIP.accent} onSend={noop} />
    </div>
  );
}
