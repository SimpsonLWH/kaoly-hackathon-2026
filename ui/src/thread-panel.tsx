import { AnimatePresence, motion } from "motion/react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { timeAgo } from "./content-helpers";
import { actions } from "./data/backend";
import { useSessionOutcomes } from "./data/session-outcomes";
import { useCanDeleteThread } from "./data/thread-delete";
import { useThreadMute } from "./data/thread-mute";
import { archiveWithUndo, confirmDeleteThread } from "./dialogs";
import { enabled } from "./features";
import { TIcon } from "./glyphs";
import { GroupPanel, useGroup } from "./group-chat";
import { LibraryItem } from "./job-panel";
import { DEFAULT_SETTINGS, libraryRows } from "./model";
import { usePop } from "./motion";
import { plainError } from "./request";
import { go } from "./router";
import { SavedFiles } from "./saved-files";
import { deleteJob } from "./store";
import {
  type DetailSection,
  MODE_NAMES,
  outcomeLine,
  PERMISSION_HELP,
  panelDirty,
  permissionOptions,
  toggleSection,
} from "./thread-panel-model";
import { ThreadToolInventory } from "./tool-inventory";
import type { AgentMode, AgentSettings, Session } from "./types";
import "./thread-panel.css";

// The thread's details card. The header's ⓘ button opens a small card anchored under it
// (a popover, not a side panel). Three sections open in place, one at a time: Files and tools,
// Permissions and Settings (Today and the Library come back when something is behind them). Closes on Escape, an outside click, or the button again.

export const MODE_LABEL: Record<AgentMode, string> = MODE_NAMES;

const OPEN_EVENT = "split:thread-details";

/** Opens the details card at one section: the composer's privacy button opens Permissions. */
export function openThreadDetails(section: DetailSection) {
  window.dispatchEvent(new CustomEvent<DetailSection>(OPEN_EVENT, { detail: section }));
}

/** The header's ⓘ button and, when it is open, the card under it. */
export function ThreadDetails({ id, session, waiting }: { id: string; session?: Session; waiting: boolean }) {
  const [open, setOpen] = useState(false);
  const [section, setSection] = useState<DetailSection | null>(null);
  const anchor = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  // Closing the card forgets its open section, so the next open starts closed.
  useEffect(() => {
    if (!open) setSection(null);
  }, [open]);

  useEffect(() => {
    const show = (e: Event) => {
      setOpen(true);
      setSection((e as CustomEvent<DetailSection>).detail);
    };
    window.addEventListener(OPEN_EVENT, show);
    return () => window.removeEventListener(OPEN_EVENT, show);
  }, []);

  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => {
      if (!anchor.current?.contains(e.target as Node)) setOpen(false);
    };
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      button.current?.focus();
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", key);
    };
  }, [open]);

  const row = (key: DetailSection, title: string, right?: ReactNode, body?: ReactNode) => (
    <Accordion
      title={title}
      right={right}
      open={section === key}
      onToggle={() => setSection((s) => toggleSection(s, key))}
    >
      {body}
    </Accordion>
  );

  const pop = usePop("top right");
  const group = useGroup(id);
  return (
    <div className="tp-anchor" ref={anchor}>
      <button
        ref={button}
        type="button"
        className={`head-icon${open ? " on" : ""}`}
        aria-label="Show thread details"
        aria-expanded={open}
        aria-haspopup="dialog"
        data-tip="Thread details"
        onClick={() => setOpen((o) => !o)}
      >
        <TIcon name="threadDetails" size={14} stroke={2} />
        {waiting && !open && <span className="dot" aria-hidden="true" />}
      </button>
      <AnimatePresence>
        {open && (
          <motion.div className="tp-pop" role="dialog" aria-label="Thread details" {...pop}>
            <div className="tp">
              {row("resources", "Files and tools", undefined, session && <ResourcesBody id={id} session={session} />)}
              {row("work", "Recent work", undefined, <WorkBody id={id} />)}
              {group && row("people", "People", undefined, <GroupPanel threadId={id} view={group} />)}
              {row(
                "permissions",
                "Permissions",
                <span>{MODE_LABEL[(session?.settings ?? DEFAULT_SETTINGS).mode]}</span>,
                session && <PermissionsBody id={id} session={session} />,
              )}
              {row("settings", "Settings", undefined, <SettingsBody id={id} />)}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/** One section: its title row (a value on the right) and the body under it, when open. */
function Accordion(props: {
  title: string;
  right?: ReactNode;
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
}) {
  return (
    <section className="tp-section">
      <button type="button" className="tp-head" aria-expanded={props.open} onClick={props.onToggle}>
        <span className="tp-title">
          {props.title}
          <TIcon name="chevronRight" size={14} className={props.open ? "tp-chev open" : "tp-chev"} />
        </span>
        {props.right && <span className="tp-right">{props.right}</span>}
      </button>
      <div className={`tp-collapse${props.open ? " open" : ""}`} inert={!props.open}>
        <div className="tp-collapse-inner">
          <div className="tp-body">{props.children}</div>
        </div>
      </div>
    </section>
  );
}

/** Files and tools: what the thread has made, then what Split can use here. */
function ResourcesBody({ id, session }: { id: string; session: Session }) {
  const rows = libraryRows(session.library);
  return (
    <>
      {rows.length > 0 && (
        <ul className="library">
          {rows.map((row) => (
            <LibraryItem key={row.key} row={row} />
          ))}
        </ul>
      )}
      <h3 className="tp-subhead">What Pemblo can use here</h3>
      <ThreadToolInventory threadId={id} />
      <SavedFiles />
    </>
  );
}

function LockIcon({ size = 18 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="5" y="11" width="14" height="10" rx="2" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </svg>
  );
}

/** Permissions: Auto and Strict as cards, each with its caption on ⓘ, the instructions, and Save. */
function PermissionsBody({ id, session }: { id: string; session: Session }) {
  const saved: AgentSettings = session.settings ?? DEFAULT_SETTINGS;
  const [draft, setDraft] = useState<AgentSettings>(saved);
  const [howOpen, setHowOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  // What's saved lands in the form, unless you're changing it.
  useEffect(() => {
    if (!panelDirty(saved, draft)) setDraft(saved);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [saved.mode, saved.instructions]);
  const dirty = panelDirty(saved, draft);
  return (
    <>
      <div className="tp-row-head">
        <span className="tp-label">Approval level</span>
        <button type="button" className="tp-link" aria-expanded={howOpen} onClick={() => setHowOpen((v) => !v)}>
          What the options mean
        </button>
      </div>
      {howOpen && (
        <p className="tp-muted">
          Auto checks only risky requests. Strict checks before anything changes or sends. Changes apply from your next
          message.
        </p>
      )}
      <div className="tp-options" role="radiogroup" aria-label="Approval level">
        {permissionOptions(saved.mode).map((mode) => {
          const on = draft.mode === mode;
          return (
            <button
              key={mode}
              type="button"
              role="radio"
              aria-checked={on}
              className={`tp-option${on ? " on" : ""}`}
              onClick={() => setDraft({ ...draft, mode })}
            >
              {mode === "strict" ? <LockIcon /> : <TIcon name="check" size={18} />}
              <span className="tp-option-label">{MODE_LABEL[mode]}</span>
              {PERMISSION_HELP[mode] && (
                <span
                  className="tp-info"
                  role="img"
                  data-tip={PERMISSION_HELP[mode]}
                  aria-label={`About ${MODE_LABEL[mode]}`}
                >
                  <InfoIcon />
                </span>
              )}
            </button>
          );
        })}
      </div>
      <button
        type="button"
        className={`tp-save${dirty ? " live" : ""}`}
        disabled={!dirty || saving}
        onClick={async () => {
          setSaving(true);
          await actions.setApprovalMode(id, draft.mode);
          setSaving(false);
        }}
      >
        Save
      </button>
    </>
  );
}

/** Recent work: each recent run of this thread, newest first, with how it went and when. */
function WorkBody({ id }: { id: string }) {
  const runs = useSessionOutcomes(id);
  // "5 min ago" keeps moving while the card stays open.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(t);
  }, []);
  if (runs === null)
    return (
      <p className="tp-muted" role="status">
        Loading…
      </p>
    );
  if (runs.length === 0) return <p className="tp-muted">Nothing has run in this thread yet.</p>;
  return (
    <ul className="tp-work">
      {runs.map((r) => (
        <li key={r._id} className="tp-work-row">
          <span className="tp-work-line">{outcomeLine(r)}</span>
          <span className="tp-muted">{timeAgo(r.startedAt, now)}</span>
          {r.error && <span className="tp-muted">{r.error}</span>}
        </li>
      ))}
    </ul>
  );
}

/** Settings: the thread's archive, and delete where it is switched on. */
function SettingsBody({ id }: { id: string }) {
  const canDelete = useCanDeleteThread();
  return (
    <>
      {enabled("mute-thread") && <MuteButton id={id} />}
      <ArchiveButton id={id} />
      {canDelete && <DeleteThreadButton id={id} />}
    </>
  );
}

/** Mute notifications: the thread keeps its messages, but your texts and emails stay quiet about it. */
function MuteButton({ id }: { id: string }) {
  const { muted, set } = useThreadMute(id);
  const [problem, setProblem] = useState<string | null>(null);
  if (muted === null) return null;
  const toggle = async () => {
    try {
      await set(!muted);
      setProblem(null);
    } catch (err) {
      setProblem(plainError(err));
    }
  };
  return (
    <>
      <button type="button" className="tp-plain-row" aria-pressed={muted} onClick={() => void toggle()}>
        <TIcon name={muted ? "bell" : "mute"} size={16} /> {muted ? "Turn notifications back on" : "Mute notifications"}
      </button>
      {muted && <p className="tp-muted">Quiet: your texts and emails stay silent about this thread.</p>}
      {problem && (
        <p className="tp-muted" role="alert">
          {problem}
        </p>
      )}
    </>
  );
}

/** Delete thread: asks first, then leaves the thread for Threads. */
function DeleteThreadButton({ id }: { id: string }) {
  const run = async () => {
    if (!(await confirmDeleteThread())) return;
    if (await deleteJob(id)) go({ name: "home" });
  };
  return (
    <button type="button" className="tp-plain-row danger" onClick={() => void run()}>
      <TIcon name="close" size={16} /> Delete thread
    </button>
  );
}

/** Archive hides the thread from your own lists; it's still there for everyone else. */
function ArchiveButton({ id }: { id: string }) {
  return (
    <button type="button" className="tp-plain-row" onClick={() => void archiveWithUndo(id)}>
      <TIcon name="folder" size={16} /> Archive thread
    </button>
  );
}

function InfoIcon({ size = 16 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
    >
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v5M12 8v.5" />
    </svg>
  );
}
