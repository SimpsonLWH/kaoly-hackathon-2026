// Three scroll scenes for the landing page, in their own file so they do not touch the hero or the statements scene:
// Drafts (the real Inbox on a white card over dusk clay), Trust (the real Permissions rows on white paper) and Close (Pip rises
// with the waitlist, on rust clay). The section backgrounds belong to the landing page; these scenes set text colour only.
// Each scene is a tall track with a sticky stage, driven by scroll through motion values. Reduced motion shows the end state.
// Mock data only: nothing here reaches the network. The Approve press is a landing-local state, reset when the reader scrolls back.

import { ConvexProvider } from "./backend/react";
import {
  type MotionValue,
  motion,
  useMotionTemplate,
  useMotionValueEvent,
  useScroll,
  useTransform,
} from "motion/react";
import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import type { ApprovalGroup } from "./approvals-model";
import { ApprovalRowMarkContext } from "./approvals-view";
import type { BrandName } from "./brand-icon";
import { fakeConvex } from "./data/fake-convex";
import { InboxDataProvider } from "./data/inbox-source";
import { ThreadDataProvider } from "./data/thread-source";
import { InboxPage } from "./inbox-page";
import { LandingAppTile } from "./landing-app-marks";
import { DemoCursor, type DemoCursorHandle } from "./landing-cursor";
import {
  approveFirstDraft,
  DRAFTS_INBOX_DATA,
  type DraftKind,
  draftKind,
  resetDrafts,
  undoDraft,
  useDrafts,
} from "./mock/drafts-store";
import { ASH_THREAD_DATA } from "./mock/thread-data";
import type { ToolRow } from "./tool-modes-model";
import { ToolPermissionsView } from "./tool-permissions-view";
import "./landing-scenes-b.css";
import { useSceneProgress } from "./landing-sequence";

const noNavigate = () => undefined;
const noop = () => undefined;
const sceneFake = fakeConvex({});
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

// --- Drafts -----------------------------------------------------------------------------------------------------------------

// The Inbox is the real page over the drafts store (mock/drafts-store.ts): an email, a payment in the magic browser and a file
// from a friend's Mac. The rows slide in as the reader scrolls; the cursor presses the first Approve, and Approve and Reject
// are real controls the reader can use. Nothing is sent or paid.
const DRAFT_ROW_RANGES: Array<[number, number]> = [
  [0.06, 0.2],
  [0.12, 0.26],
  [0.18, 0.32],
  [0.24, 0.38],
];
// The pointer starts gliding to the first Approve here, and presses when it lands.
const DRAFT_CURSOR_AT = 0.5;

// A kind's tile: the Gmail mark for an email, a globe for the magic browser, a laptop for a friend's Mac.
function DraftKindTile({ kind }: { kind: DraftKind }) {
  if (kind === "email") return <LandingAppTile app="gmail" />;
  return (
    <span className="lp-app-tile" aria-hidden="true">
      <svg
        width={20}
        height={20}
        viewBox="0 0 24 24"
        focusable="false"
        aria-hidden="true"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.8}
        strokeLinejoin="round"
      >
        {kind === "pay" ? (
          <>
            <circle cx={12} cy={12} r={9.5} />
            <path d="M2.5 12h19M12 2.5c3 3.2 3 15.8 0 19M12 2.5c-3 3.2-3 15.8 0 19" />
          </>
        ) : (
          <>
            <rect x={4} y={5} width={16} height={11} rx={1.5} />
            <path d="M2 19h20" />
          </>
        )}
      </svg>
    </span>
  );
}
const draftRowMark = (group: ApprovalGroup) => (
  <DraftKindTile kind={group.cards[0] ? draftKind(group.cards[0]) : "email"} />
);

// The Inbox, with the landing's providers. The page's own controls work; a visitor's click is not stopped here.
// The status toast ("Sent · Undo", "All clear") sits inside the card, above the list, so the Undo is part of the Inbox.
function DraftsInbox({ toast }: { toast: ReactNode }) {
  return (
    <ConvexProvider client={sceneFake.client}>
      <ThreadDataProvider value={ASH_THREAD_DATA}>
        <InboxDataProvider value={DRAFTS_INBOX_DATA}>
          <div className="lp-b-board">
            <div className="lp-dr-slot">{toast}</div>
            <ApprovalRowMarkContext.Provider value={draftRowMark}>
              <InboxPage navigate={noNavigate} />
            </ApprovalRowMarkContext.Provider>
          </div>
        </InboxDataProvider>
      </ThreadDataProvider>
    </ConvexProvider>
  );
}

function draftToast(drafts: ReturnType<typeof useDrafts>): ReactNode {
  if (drafts.waiting.length === 0) {
    return (
      <p className="lp-dr-toast" role="status">
        <span>All clear.</span>
        <button type="button" className="lp-dr-link" onClick={resetDrafts}>
          Reset demo
        </button>
      </p>
    );
  }
  if (!drafts.last) return null;
  return (
    <p className="lp-dr-toast" role="status">
      <span>{drafts.decided[0]?.result ?? "Answered"}</span>
      <button type="button" className="lp-dr-link" onClick={undoDraft}>
        Undo
      </button>
    </p>
  );
}

export function DraftsScene({ reduce }: { reduce: boolean }) {
  const ref = useRef<HTMLElement>(null);
  const boardRef = useRef<HTMLDivElement>(null);
  const cursor = useRef<DemoCursorHandle>(null);
  const approveRef = useRef<HTMLElement | null>(null);
  const cursorPhase = useRef<"idle" | "gliding" | "clicked">("idle");
  // Once the visitor moves, scrolls or focuses inside the section, the demo hands over and does not press again.
  const visitor = useRef(false);
  const drafts = useDrafts();
  const { scrollYProgress: progress } = useScroll({ target: ref, offset: ["start start", "end end"] });

  // Rows slide in one by one, each over its own range. Written straight onto the row element (transform and opacity only).
  const applyRows = (p: number) => {
    const board = boardRef.current;
    if (!board) return;
    const rows = board.querySelectorAll<HTMLElement>(".approvals-item");
    rows.forEach((el, i) => {
      const range = DRAFT_ROW_RANGES[i];
      const t = reduce || !range ? 1 : clamp01((p - range[0]) / (range[1] - range[0]));
      el.style.opacity = String(t);
      el.style.transform = `translateY(${(1 - t) * 24}px)`;
    });
  };
  useMotionValueEvent(progress, "change", (p) => {
    applyRows(p);
    if (reduce) return;
    // The pointer glides to the first Approve and presses it, which answers that action through the store.
    if (p < DRAFT_CURSOR_AT) {
      if (cursorPhase.current !== "idle") {
        cursorPhase.current = "idle";
        cursor.current?.hide();
      }
      return;
    }
    if (cursorPhase.current !== "idle") return;
    cursorPhase.current = "gliding";
    approveRef.current =
      boardRef.current?.querySelector<HTMLElement>(".approvals-item .approvals-line-actions .button-primary") ?? null;
    void cursor.current?.moveTo(approveRef).then((arrived) => {
      if (cursorPhase.current !== "gliding") return;
      if (!arrived) {
        cursorPhase.current = "idle";
        return;
      }
      cursorPhase.current = "clicked";
      void cursor.current?.click(approveRef).then(() => {
        if (!visitor.current) approveFirstDraft();
      });
    });
  });
  // Rows are written after the Inbox mounts.
  useEffect(() => {
    applyRows(progress.get());
  }, []);
  // The visitor takes the board: the demo's pointer leaves, and it never presses on its own again.
  useEffect(() => {
    const board = boardRef.current;
    if (!board) return;
    const take = () => {
      if (visitor.current) return;
      visitor.current = true;
      cursorPhase.current = "clicked";
      cursor.current?.hide();
    };
    const events = ["pointermove", "pointerdown", "wheel", "keydown", "focusin"] as const;
    for (const e of events) board.addEventListener(e, take, { passive: true });
    return () => {
      for (const e of events) board.removeEventListener(e, take);
    };
  }, []);

  return (
    <section
      ref={ref}
      className={reduce ? "lp-section lp-b-drafts" : "lp-scene lp-b-drafts"}
      aria-label="Drafts wait for you here"
    >
      <div className="lp-b-stage">
        <h2 className="lp-h2">Drafts wait for you here.</h2>
        <div ref={boardRef} className="lp-b-board-wrap">
          <DraftsInbox toast={draftToast(drafts)} />
          <DemoCursor ref={cursor} reduce={reduce} />
        </div>
      </div>
    </section>
  );
}

// --- Trust ------------------------------------------------------------------------------------------------------------------

// The four actions Ash's AI employee can take. Pay always asks: its row has no "Always allow" to give.
const TRUST_TOOLS: Array<{ tool: string; title: string; canAlwaysAllow: boolean }> = [
  { tool: "send", title: "send an email", canAlwaysAllow: true },
  { tool: "event", title: "book a calendar event", canAlwaysAllow: true },
  { tool: "share", title: "share a file", canAlwaysAllow: true },
  { tool: "pay", title: "pay", canAlwaysAllow: false },
];
// Each allowed row flips at its own point in the scroll, in the order listed. Pay never flips.
const TRUST_FLIP_AT = [0.12, 0.24, 0.36];
const TRUST_LINES: ReadonlyArray<readonly [string, string, [number, number]]> = [
  ["You set the limits.", "Choose what your AI employee can read and do, app by app.", [0.44, 0.52]],
  ["Nothing goes out without you.", "Every email, invite and purchase waits for your yes.", [0.52, 0.6]],
  ["Hand over more as you go.", "As your days change, give your AI employee more or take it back.", [0.6, 0.68]],
  ["See everything it did.", "A full log of what your AI employee read and did.", [0.68, 0.76]],
];

const TRUST_APP: Record<string, BrandName | "card"> = {
  send: "gmail",
  event: "google-calendar",
  share: "google-drive",
  pay: "card",
};
const trustMark = (row: ToolRow) => <LandingAppTile app={TRUST_APP[row.tool] ?? "card"} />;

function trustRows(flipped: number, reduce: boolean): ToolRow[] {
  return TRUST_TOOLS.map((t, i) => ({
    tool: t.tool,
    title: t.title,
    canAlwaysAllow: t.canAlwaysAllow,
    mode: t.canAlwaysAllow && (reduce || i < flipped) ? "always_allow" : "ask",
  }));
}

export function TrustScene({ reduce }: { reduce: boolean }) {
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress: progress } = useScroll({ target: ref, offset: ["start start", "end end"] });
  const [flipped, setFlipped] = useState(reduce ? TRUST_FLIP_AT.length : 0);
  useMotionValueEvent(progress, "change", (p) => {
    if (reduce) return;
    setFlipped(TRUST_FLIP_AT.filter((at) => p >= at).length);
  });
  const rows = useMemo(() => trustRows(flipped, reduce), [flipped, reduce]);
  const pay = useTransform(progress, [0.4, 0.46], [0, 1]);
  return (
    <section
      ref={ref}
      className={reduce ? "lp-section lp-b-trust" : "lp-scene lp-b-trust"}
      aria-label="You decide how much your AI employee does"
    >
      <div className="lp-b-stage">
        <h2 className="lp-h2">You decide how much your AI employee does.</h2>
        <div className="lp-b-column">
          <ToolPermissionsView
            rows={rows}
            busy={new Set()}
            onAllow={noop}
            onRevoke={noop}
            embedded
            rowMark={trustMark}
          />
          <motion.p className="lp-b-note" style={{ opacity: reduce ? 1 : pay }}>
            Money always asks.
          </motion.p>
          <ul className="lp-b-lines">
            {TRUST_LINES.map(([lead, consequence, range]) => (
              <ScrollLine key={lead} progress={progress} range={range} reduce={reduce}>
                <b>{lead}</b>
                <span>{consequence}</span>
              </ScrollLine>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

// One line that fades and rises into place over its own scroll range.
function ScrollLine({
  progress,
  range,
  reduce,
  as = "li",
  children,
}: {
  progress: MotionValue<number>;
  range: [number, number];
  reduce: boolean;
  as?: "li" | "div";
  children: ReactNode;
}) {
  const opacity = useTransform(progress, range, [0, 1]);
  const y = useTransform(progress, range, [12, 0]);
  const transform = useMotionTemplate`translateY(${y}px)`;
  const style = reduce ? undefined : { opacity, transform };
  return as === "li" ? (
    <motion.li style={style}>{children}</motion.li>
  ) : (
    <motion.div style={style}>{children}</motion.div>
  );
}

// --- Close ------------------------------------------------------------------------------------------------------------------

// Pip rises from below the fold, overshoots a hair, and settles; then the line and the waitlist come in above it.
// Under reduced motion it is already in place.
export function CloseScene({ reduce, waitlist }: { reduce: boolean; waitlist: ReactNode }) {
  const ref = useRef<HTMLElement>(null);
  // On a phone the close comes in by itself once it is on screen, in 2.5 seconds.
  const progress = useSceneProgress(ref, 2.5, { reduce });
  const rise = useTransform(progress, [0, 0.38, 0.46], [60, -3, 0]);
  const riseOpacity = useTransform(progress, [0, 0.3], [0, 1]);
  const riseTransform = useMotionTemplate`translateY(${rise}%)`;
  return (
    <section
      ref={ref}
      id="waitlist"
      className={reduce ? "lp-section lp-b-close" : "lp-scene lp-b-close"}
      aria-label="Join the waitlist"
    >
      <div className="lp-b-stage">
        <motion.div
          className="lp-b-pip"
          style={reduce ? undefined : { opacity: riseOpacity, transform: riseTransform }}
        >
          <img src="/landing/pose-pip-peek.webp" width={240} height={240} alt="" />
        </motion.div>
        <ScrollLine progress={progress} range={[0.4, 0.55]} reduce={reduce} as="div">
          <h2 className="lp-h2 lp-b-close-head">We're letting people in a few at a time.</h2>
        </ScrollLine>
        <ScrollLine progress={progress} range={[0.5, 0.65]} reduce={reduce} as="div">
          <p className="lp-b-close-line">Join now to be early.</p>
        </ScrollLine>
        <ScrollLine progress={progress} range={[0.6, 0.75]} reduce={reduce} as="div">
          <div className="lp-b-form">{waitlist}</div>
        </ScrollLine>
      </div>
    </section>
  );
}
