import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { type CSSProperties, useEffect, useRef, useState } from "react";
import { CAST, type CastCharacter, castFor, mascotUrl } from "./agent-accent";
import { characterPatch, SERVER_DEFAULT_NAMES } from "./agent-character-model";
import { isValidName } from "./agent-helpers";
import { api } from "./api";
import { TIcon } from "./glyphs";
import { plainError } from "./request";
import type { AgentIdentity } from "./types";
import "./agent-character.css";
import { useFocusTrap } from "./focus-trap";

// The "Change" dialog for the agent's character (measured at 1440 wide): a 576px modal tinted by
// the character it previews. Up top, the name in a large serif with a dotted underline (typed into
// in place) and a shuffle button, the character's line and the agent's email in spaced caps; the
// character large on the right, bleeding off the edges. Below, a five-column grid of tiles, each on its
// own tint, with no labels (the name is the tile's label and tooltip). Picking a tile only previews
// it; Continue saves the character, and the name if it changed, through the agent API.
//
// Motion: the dialog fades and scales from 0.95 in 200ms and fades out in 190ms; tiles lift on
// hover; the big character crossfades when the preview changes. Reduced motion keeps only fades.

function errorText(err: unknown): string {
  return plainError(err);
}

const EASE = [0.23, 1, 0.32, 1] as const;

export function CharacterPicker(props: {
  identity: AgentIdentity;
  email: string | null;
  open: boolean;
  onClose: () => void;
  onSaved: (i: AgentIdentity) => void;
  onProblem: (m: string | null) => void;
  /** Saves the changes and answers with the identity they leave. Without one, the old server is asked. */
  save?: (patch: Partial<AgentIdentity>) => Promise<AgentIdentity>;
}) {
  return <AnimatePresence>{props.open && <PickerDialog key="picker" {...props} />}</AnimatePresence>;
}

function PickerDialog({
  identity,
  email,
  onClose,
  onSaved,
  onProblem,
  save: saveChanges,
}: {
  identity: AgentIdentity;
  email: string | null;
  onClose: () => void;
  onSaved: (i: AgentIdentity) => void;
  onProblem: (m: string | null) => void;
  save?: (patch: Partial<AgentIdentity>) => Promise<AgentIdentity>;
}) {
  useFocusTrap();
  const reduce = useReducedMotion();
  const current = castFor(identity);
  const [picked, setPicked] = useState(current.id);
  const [name, setName] = useState(identity.name);
  const [named, setNamed] = useState(false);
  const [busy, setBusy] = useState(false);
  const dialog = useRef<HTMLDivElement>(null);
  const sel: CastCharacter = CAST.find((c) => c.id === picked) ?? current;

  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeRef.current();
    };
    window.addEventListener("keydown", onKey);
    dialog.current?.focus();
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Picking a character suggests its name only while the agent still has the server's default name
  // and the person hasn't typed one here (the same rule the save follows).
  function preview(cast: CastCharacter) {
    setPicked(cast.id);
    if (!named && SERVER_DEFAULT_NAMES.includes(identity.name)) setName(cast.defaultName);
  }

  function shuffle() {
    const others = CAST.filter((c) => c.id !== picked);
    const next = others[Math.floor(Math.random() * others.length)];
    if (next) preview(next);
  }

  const trimmed = name.trim();
  const nameOk = isValidName(trimmed);

  async function save() {
    const patch: Partial<AgentIdentity> = sel.id === current.id ? {} : characterPatch(identity, sel);
    if (trimmed !== identity.name) patch.name = trimmed;
    else delete patch.name;
    if (Object.keys(patch).length === 0) return onClose();
    setBusy(true);
    onProblem(null);
    try {
      onSaved(
        saveChanges
          ? await saveChanges(patch)
          : (await api.saveAgent(patch as Parameters<typeof api.saveAgent>[0])).identity,
      );
      onClose();
    } catch (err: unknown) {
      onProblem(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  const fade = { duration: reduce ? 0 : 0.15, ease: EASE };
  return (
    <motion.div
      className="aide-overlay"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1, transition: fade }}
      exit={{ opacity: 0, transition: { duration: reduce ? 0 : 0.19, ease: EASE } }}
    >
      <motion.div
        ref={dialog}
        tabIndex={-1}
        className="aide-dialog"
        role="dialog"
        aria-modal="true"
        aria-label="Change your AI employee's character"
        style={{ "--agent": sel.hex } as CSSProperties}
        initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1, transition: { duration: reduce ? 0 : 0.2, ease: EASE } }}
        exit={{ opacity: 0, transition: { duration: reduce ? 0 : 0.19, ease: EASE } }}
      >
        <header className="aide-dialog-head">
          <div className="aide-dialog-copy">
            <div className="aide-dialog-nameline">
              <input
                className="aide-dialog-name"
                aria-label="Your AI employee's name"
                value={name}
                maxLength={24}
                size={Math.max(4, name.length)}
                spellCheck={false}
                aria-invalid={!nameOk}
                onChange={(e) => {
                  setNamed(true);
                  setName(e.target.value);
                }}
              />
              <button
                type="button"
                className="aide-dialog-shuffle"
                aria-label="Pick a random character"
                title="Shuffle"
                onClick={shuffle}
              >
                <TIcon name="shuffle" size={20} />
              </button>
            </div>
            <p className="aide-dialog-tagline">{sel.caption}</p>
            {email && <p className="aide-dialog-mail">{email}</p>}
          </div>
          <div className="aide-dialog-stage" aria-hidden="true">
            <AnimatePresence initial={false}>
              <motion.img
                key={sel.id}
                className="aide-dialog-art"
                src={mascotUrl(sel.slug)}
                alt=""
                initial={{ opacity: 0 }}
                animate={{ opacity: 1, transition: { duration: reduce ? 0 : 0.22, ease: EASE } }}
                exit={{ opacity: 0, transition: { duration: reduce ? 0 : 0.18, ease: EASE } }}
              />
            </AnimatePresence>
          </div>
          <button type="button" className="aide-close" aria-label="Close" onClick={onClose}>
            <TIcon name="close" size={18} />
          </button>
        </header>
        <ul className="aide-grid" aria-label="Characters">
          {CAST.map((cast) => {
            const on = cast.id === picked;
            return (
              <li key={cast.id}>
                <button
                  type="button"
                  className={`aide-tile${on ? " on" : ""}`}
                  aria-pressed={on}
                  aria-label={cast.name}
                  title={cast.name}
                  style={{ "--agent": cast.hex } as CSSProperties}
                  onClick={() => preview(cast)}
                >
                  <img src={mascotUrl(cast.slug)} alt="" />
                </button>
              </li>
            );
          })}
        </ul>
        <footer className="aide-dialog-foot">
          <span className="aide-dialog-count">{CAST.length} characters</span>
          <button type="button" className="aide-continue" disabled={busy || !nameOk} onClick={() => void save()}>
            {busy ? "Saving…" : "Continue"}
            <TIcon name="chevronRight" size={18} />
          </button>
        </footer>
      </motion.div>
    </motion.div>
  );
}
