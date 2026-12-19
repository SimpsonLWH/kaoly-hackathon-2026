import { AnimatePresence, motion } from "motion/react";
import { type ReactNode, useEffect, useState } from "react";
import { archiveWithUndo } from "./dialogs";
import { DEFAULT_SETTINGS, type LibraryRow, libraryRows } from "./model";
import { go } from "./router";
import { archive, deleteJob, saveSettings } from "./store";
import type { AgentMode, AgentSettings, Session } from "./types";
import { Button, Icon, SPRING } from "./ui";

// The job's own settings, under the panel's tabs: the library, your agent, and archive and delete.
// Each part folds away on its title.

/** A section of the panel that folds away; the title is the button. */
function PanelSection({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  const [open, setOpen] = useState(true);
  return (
    <section className="panel-section">
      <button
        type="button"
        className="panel-section-head"
        aria-expanded={open}
        aria-controls={`${id}-body`}
        onClick={() => setOpen((o) => !o)}
      >
        <span>{title}</span>
        <span className={`panel-chevron${open ? " open" : ""}`} aria-hidden="true">
          <Icon name="chevron" size={14} />
        </span>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            id={`${id}-body`}
            className="panel-section-body"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={SPRING}
          >
            {children}
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}

/** Pages open in a new tab; files show their name. */
export function LibraryItem({ row }: { row: LibraryRow }) {
  const inner = (
    <>
      <span className="library-glyph" aria-hidden="true">
        {row.host ? row.host[0] : <Icon name="attach" size={10} />}
      </span>
      <span className="library-text">
        <span className="library-title">{row.title}</span>
        {row.host && row.host !== row.title && <span className="library-host">{row.host}</span>}
      </span>
    </>
  );
  return (
    <li>
      {row.href ? (
        <a className="library-row" href={row.href} target="_blank" rel="noopener noreferrer">
          {inner}
        </a>
      ) : (
        <div className="library-row">{inner}</div>
      )}
    </li>
  );
}

const MODES: { value: AgentMode; label: string; detail: string }[] = [
  {
    value: "auto",
    label: "Auto",
    detail:
      "Anyone in this job can ask your AI employee to look things up. Anything that sends, posts, changes or deletes still asks you first.",
  },
  {
    value: "balanced",
    label: "Balanced",
    detail: "Only you can ask without your Go. Anything that sends, posts, changes or deletes asks you first.",
  },
  {
    value: "strict",
    label: "Strict",
    detail:
      "Only you can ask. It asks before it starts, before every click or typing, and before it hands back its result.",
  },
];

/** Your agent for this job: how it works, and the instructions you give it. Only your own. */
function YourAgent({ id, settings }: { id: string; settings: AgentSettings }) {
  const [text, setText] = useState(settings.instructions);
  // Shows what's saved, so a Save (or a change from another device) lands in the box.
  useEffect(() => setText(settings.instructions), [settings.instructions]);
  const dirty = text.trim() !== settings.instructions;
  return (
    <>
      <div className="agent-modes" role="radiogroup" aria-label="How your AI employee works in this job">
        {MODES.map((m) => (
          <button
            key={m.value}
            type="button"
            role="radio"
            aria-checked={settings.mode === m.value}
            className={`agent-mode${settings.mode === m.value ? " on" : ""}`}
            onClick={() => void saveSettings(id, { mode: m.value })}
          >
            <span className="agent-mode-dot" aria-hidden="true" />
            <span className="agent-mode-text">
              <span className="agent-mode-label">{m.label}</span>
              <span className="agent-mode-detail">{m.detail}</span>
            </span>
          </button>
        ))}
      </div>
      <label className="agent-instructions">
        <span>Extra notes</span>
        <textarea
          value={text}
          rows={3}
          maxLength={2000}
          placeholder="e.g. Help with the launch, but keep budgets and hiring out of it"
          onChange={(e) => setText(e.target.value)}
        />
      </label>
      <div className="agent-save">
        <Button kind="secondary" disabled={!dirty} onClick={() => void saveSettings(id, { instructions: text.trim() })}>
          Save
        </Button>
      </div>
    </>
  );
}

/** Delete for everyone, starter only, behind a second step. */
export function DeleteJob({ id }: { id: string }) {
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  if (!asking) {
    return (
      <button type="button" className="text-button" onClick={() => setAsking(true)}>
        Delete job
      </button>
    );
  }
  return (
    <div className="delete-confirm">
      <p>Delete this job for everyone? This can’t be undone.</p>
      <div className="card-actions">
        <Button kind="secondary" onClick={() => setAsking(false)}>
          Keep it
        </Button>
        <Button
          kind="primary"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            if (await deleteJob(id)) go({ name: "home" });
            else setBusy(false);
          }}
        >
          Delete
        </Button>
      </div>
    </div>
  );
}

export function JobPanelSettings({ id, session, me }: { id: string; session: Session; me: string | undefined }) {
  const rows = libraryRows(session.library);
  return (
    <div className="job-sections">
      <PanelSection id="library" title="Library">
        {rows.length ? (
          <ul className="library">
            {rows.map((row) => (
              <LibraryItem key={row.key} row={row} />
            ))}
          </ul>
        ) : (
          <p className="empty">Pages and files this job uses show up here.</p>
        )}
      </PanelSection>
      <PanelSection id="agent" title="Your AI employee">
        <YourAgent id={id} settings={session.settings ?? DEFAULT_SETTINGS} />
      </PanelSection>
      <div className="job-actions">
        <Button kind="secondary" onClick={() => void (session.archived ? archive(id, false) : archiveWithUndo(id))}>
          {session.archived ? "Unarchive" : "Archive"}
        </Button>
        {me !== undefined && session.startedBy === me && <DeleteJob id={id} />}
      </div>
    </div>
  );
}
