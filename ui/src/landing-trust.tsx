// The trust section of the landing page: a compact copy of the in-app "What your AI employee can do" page, in one centred card.
// Each unlocked row takes a segmented control (On its own, Ask first, Off); the locked row shows a lock and nudges when pressed.
// Logos are local files (public/landing) or the app's own brand marks, so the page makes no network calls. Mock state only.

import { type KeyboardEvent, type ReactElement, useId, useRef, useState } from "react";
import { BrandIcon, type BrandName } from "./brand-icon";
import "./brand-icon.css";
import "./landing-trust.css";

type Access = "own" | "ask" | "off";
// The marks a row can show: an app's brand mark, a local logo file, a neutral glyph, or the Link wordmark.
type Mark = BrandName | "slack" | "claude" | "openai" | "laptop" | "card" | "link";

const IMAGE_MARKS: Partial<Record<Mark, string>> = {
  slack: "/landing/slack-hash.svg",
  claude: "/landing/claude.svg",
  openai: "/landing/openai.svg",
};

type Row = {
  id: string;
  action: string;
  marks: Mark[];
  group: "own" | "ask" | "locked";
  // Locked rows: the line shown when pressed.
  nudge?: string;
};

// The seven rows the card shows. "own" rows start On its own, "ask" rows start Ask first.
const ROWS: Row[] = [
  { id: "mail", action: "Read and sort your mail", marks: ["gmail"], group: "own" },
  { id: "slack", action: "Check Slack", marks: ["slack"], group: "own" },
  { id: "claude", action: "Use Claude", marks: ["claude"], group: "own" },
  { id: "chatgpt", action: "Use ChatGPT", marks: ["openai"], group: "own" },
  { id: "send", action: "Send emails and messages", marks: ["gmail"], group: "ask" },
  { id: "mac", action: "Use your Mac", marks: ["laptop"], group: "ask" },
  { id: "friends-mac", action: "Reach friends' Macs", marks: ["laptop"], group: "ask" },
  { id: "pay", action: "Pay or buy anything", marks: ["link", "card"], group: "locked", nudge: "Money always asks" },
];

const SEGMENTS: ReadonlyArray<readonly [Access, string]> = [
  ["own", "On its own"],
  ["ask", "Ask first"],
  ["off", "Off"],
];
// The live state: shown as the control's tooltip.
const LIVE_STATE: Record<Access, string> = {
  own: "Runs without asking you",
  ask: "Waits for your yes",
  off: "Off",
};
const LOCKED_STATE = "Each one waits for your yes";

// Neutral glyphs for the things that have no logo. Drawn flat on a 24px grid.
function GlyphMark({ name }: { name: "laptop" | "card" }) {
  const paths: Record<"laptop" | "card", ReactElement> = {
    laptop: (
      <>
        <rect x="5.5" y="5" width="13" height="10" rx="1.5" />
        <path d="M2.5 18h19l-1.2-2.4H3.7z" />
      </>
    ),
    card: (
      <>
        <rect x="2.5" y="5" width="19" height="14" rx="2.5" />
        <path d="M2.5 10h19M6 15h4" />
      </>
    ),
  };
  return (
    <svg
      width={20}
      height={20}
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {paths[name]}
    </svg>
  );
}

function MarkIcon({ name }: { name: Mark }) {
  if (name === "laptop" || name === "card") return <GlyphMark name={name} />;
  if (name === "link") return <span className="lp-trust-link">Link</span>;
  const src = IMAGE_MARKS[name];
  if (src) return <img src={src} width={20} height={20} alt="" className="lp-trust-img" />;
  return <BrandIcon name={name as BrandName} size={20} />;
}

function MarkTile({ name }: { name: Mark }) {
  return (
    <span className={`lp-trust-mark${name === "link" ? " is-link" : ""}`} aria-hidden="true">
      <MarkIcon name={name} />
    </span>
  );
}

function LockIcon() {
  return (
    <svg
      width={14}
      height={14}
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.2}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="5" y="11" width="14" height="10" rx="2" />
      <path d="M8 11V7a4 4 0 0 1 8 0v4" />
    </svg>
  );
}

// Three choices as a radio group (APG pattern): one tab stop, arrow keys move and choose.
function Segmented({
  label,
  value,
  tooltip,
  onChange,
}: {
  label: string;
  value: Access;
  tooltip: string;
  onChange: (v: Access) => void;
}) {
  const buttons = useRef<Array<HTMLButtonElement | null>>([]);
  const onKey = (e: KeyboardEvent<HTMLButtonElement>, i: number) => {
    const n = SEGMENTS.length;
    let next: number | null = null;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") next = (i + 1) % n;
    if (e.key === "ArrowLeft" || e.key === "ArrowUp") next = (i - 1 + n) % n;
    if (e.key === "Home") next = 0;
    if (e.key === "End") next = n - 1;
    const target = next === null ? undefined : SEGMENTS[next];
    if (!target || next === null) return;
    e.preventDefault();
    onChange(target[0]);
    buttons.current[next]?.focus();
  };
  return (
    <div role="radiogroup" aria-label={label} title={tooltip} className="lp-trust-seg">
      {SEGMENTS.map(([v, text], i) => {
        const checked = v === value;
        return (
          <button
            key={v}
            ref={(el) => {
              buttons.current[i] = el;
            }}
            type="button"
            role="radio"
            aria-checked={checked}
            tabIndex={checked ? 0 : -1}
            className="lp-trust-option"
            onClick={() => onChange(v)}
            onKeyDown={(e) => onKey(e, i)}
          >
            {text}
          </button>
        );
      })}
    </div>
  );
}

function TrustRow({
  row,
  mode,
  nudged,
  onMode,
  onNudge,
}: {
  row: Row;
  mode: Access;
  nudged: boolean;
  onMode: (id: string, v: Access) => void;
  onNudge: (id: string) => void;
}) {
  const titleId = useId();
  const lockId = useId();
  const locked = row.nudge !== undefined;
  return (
    <li className="lp-trust-row" data-access={locked ? "locked" : mode}>
      <span className="lp-trust-marks">
        {row.marks.map((m) => (
          <MarkTile key={m} name={m} />
        ))}
      </span>
      <p id={titleId} className="lp-trust-action">
        {row.action}
      </p>
      {locked ? (
        <button
          type="button"
          className={`lp-trust-lock${nudged ? " is-nudged" : ""}`}
          aria-labelledby={`${titleId} ${lockId}`}
          title={LOCKED_STATE}
          onClick={() => onNudge(row.id)}
        >
          <LockIcon />
          <span id={lockId} aria-live="polite">
            {nudged && row.nudge ? row.nudge : "Always asks"}
          </span>
        </button>
      ) : (
        <Segmented label={row.action} value={mode} tooltip={LIVE_STATE[mode]} onChange={(v) => onMode(row.id, v)} />
      )}
    </li>
  );
}

export function TrustScene({ reduce }: { reduce: boolean }) {
  const headingId = useId();
  const [modes, setModes] = useState<Record<string, Access>>(() =>
    Object.fromEntries(ROWS.filter((r) => !r.nudge).map((r) => [r.id, r.group === "own" ? "own" : "ask"])),
  );
  const [nudgedId, setNudgedId] = useState<string | null>(null);

  return (
    <section className={`lp-section lp-trust${reduce ? " is-reduce" : ""}`} aria-labelledby={headingId}>
      <h2 id={headingId} className="lp-trust-h">
        You decide how much your AI employee does.
      </h2>
      <ul className="lp-trust-card">
        {ROWS.map((row) => (
          <TrustRow
            key={row.id}
            row={row}
            mode={modes[row.id] ?? "own"}
            nudged={nudgedId === row.id}
            onMode={(id, v) => setModes((m) => ({ ...m, [id]: v }))}
            onNudge={setNudgedId}
          />
        ))}
      </ul>
      <p className="lp-trust-note">Sends wait for your yes, unless you say otherwise.</p>
    </section>
  );
}
