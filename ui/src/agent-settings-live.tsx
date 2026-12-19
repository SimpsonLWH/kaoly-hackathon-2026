import { Component, type ReactNode, useEffect, useRef, useState } from "react";
import { castFor, mascotUrl } from "./agent-accent";
import { CharacterPicker } from "./agent-character";
import "./agent-settings.css";
import { useAgentNames } from "./data/agent-names";
import { useMemoryNotes } from "./data/memory-notes";
import { madeOn, useYourPemble } from "./data/your-pemble";
import { TIcon } from "./glyphs";
import { type VoiceSource, useVoice } from "./backend/live-voice";
import { SettingsSelect } from "./settings-select";
import { AGENT_NAME } from "./thread-panel-model";
import type { AgentIdentity } from "./types";

// Settings → Your AI employee, live: its picture and name, the address it writes from, what to call you, then whatever the page puts under
// them (what it can do). Only what is stored is here: the two names, the character, its address, your own addresses and what it
// remembers for you. The writing style is Tom's real one, kept per session on the server (backend/live-voice.ts).

// The most a name can be (convex/assistantNames.ts NAME_MAX).
const NAME_LIMIT = 40;

function NameField({
  label,
  value,
  placeholder,
  whenEmpty,
  onSave,
}: {
  label: string;
  value: string;
  placeholder: string;
  /** What leaving the field empty means, said in a line under it. */
  whenEmpty: string;
  onSave: (name: string) => Promise<boolean>;
}) {
  const [text, setText] = useState(value);
  const typing = useRef(false);
  const saving = useRef(false);
  // A name saved elsewhere, or put back after a refusal, shows here, but never over what is being typed.
  useEffect(() => {
    if (!typing.current) setText(value);
  }, [value]);
  const commit = async () => {
    if (saving.current) return;
    const next = text.trim();
    setText(next);
    if (next === value) return;
    saving.current = true;
    try {
      if (!(await onSave(next))) setText(value);
    } finally {
      saving.current = false;
    }
  };
  const left = NAME_LIMIT - [...text].length;
  const note =
    text.trim() === "" ? whenEmpty : left <= 8 ? `${left} ${left === 1 ? "character" : "characters"} left` : null;
  return (
    <>
      <label className="aide-field">
        <span className="aide-label">{label}</span>
        <input
          className="aide-input"
          value={text}
          maxLength={NAME_LIMIT}
          placeholder={placeholder}
          onChange={(e) => setText(e.target.value)}
          onFocus={() => {
            typing.current = true;
          }}
          onBlur={() => {
            typing.current = false;
            void commit();
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              void commit();
            }
          }}
        />
      </label>
      {note && <p className="aide-note">{note}</p>}
    </>
  );
}

/** Draws nothing when what is inside cannot be read, so a missing answer never takes the page with it. */
class Quiet extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  override render() {
    return this.state.failed ? null : this.props.children;
  }
}

/** What your AI employee remembers for you: the list, with Delete on each, and a field to add one. */
function MemoryCard() {
  const { notes, problem, removeProblem, clearProblem, add, remove } = useMemoryNotes();
  const [going, setGoing] = useState<ReadonlySet<string>>(new Set());
  const inFlight = useRef(false);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const t = text.trim();
    if (!t || !notes || inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    try {
      if (await add(t)) setText("");
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  };
  const forget = async (id: string) => {
    if (going.has(id)) return;
    setGoing((g) => new Set(g).add(id));
    try {
      await remove(id);
    } finally {
      setGoing((g) => {
        const next = new Set(g);
        next.delete(id);
        return next;
      });
    }
  };
  return (
    <div className="aide-card agent-memory">
      <h2 className="aide-card-title">Memory</h2>
      <p className="row-detail">
        Notes for your AI employee. They are kept for this visit only, and Tom's quotes do not read them yet.
      </p>
      {notes === null && <p className="empty">Loading…</p>}
      {notes?.length === 0 && <p className="empty">Nothing saved yet.</p>}
      {notes && notes.length > 0 && (
        <ul className="agent-memories">
          {notes.map((m) => (
            <li key={m.id} className="agent-memory-row">
              <span className="agent-memory-text">{m.text}</span>
              <button
                type="button"
                className="text-action"
                aria-label={`Delete memory: ${m.text}`}
                disabled={going.has(m.id)}
                onClick={() => void forget(m.id)}
              >
                Delete
              </button>
            </li>
          ))}
        </ul>
      )}
      {removeProblem && (
        <p className="problem" role="alert">
          {removeProblem}
        </p>
      )}
      <form className="agent-memory-add" onSubmit={(e) => void submit(e)}>
        <input
          aria-label="Something to remember"
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            clearProblem();
          }}
          placeholder="For example: always CC finance on refunds"
          maxLength={500}
        />
        <button type="submit" className="button button-glass" disabled={busy || !text.trim() || !notes}>
          Remember
        </button>
      </form>
      {problem && (
        <p className="problem" role="alert">
          {problem}
        </p>
      )}
    </div>
  );
}

// What each source of a writing style means, under its label (the labels come from /api/voice/presets).
const SOURCE_LINES: Record<VoiceSource, string> = {
  staff: "Tom learns the style from a real staff member's emails and Teams messages.",
  custom: "Describe the style in your own words, 3 to 500 characters.",
  samples: "Paste 3 to 10 texts, one blank line between each. Only the style notes are kept, not the texts.",
};

const sourceOrder: VoiceSource[] = ["staff", "custom", "samples"];

/** How Tom writes (his quote cover notes and chases): copy a Brévane staff member, describe a style, or paste samples.
 * Saved per session on the server (/api/voice), and previewed as a real cover note. */
function PersonalityCard({ slug }: { slug: string }) {
  const { presets, profile, preview, previewing, problem, save, runPreview } = useVoice("emp_tom_01");
  const [source, setSource] = useState<VoiceSource | null>(null);
  const [staffId, setStaffId] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  // "Saved" shows for a moment after a change goes through.
  const [saved, setSaved] = useState(false);
  const savedTimer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(savedTimer.current), []);
  const asked = useRef(false);
  useEffect(() => {
    if (profile && !asked.current) {
      asked.current = true;
      void runPreview();
    }
  }, [profile, runPreview]);
  const flashSaved = () => {
    setSaved(true);
    window.clearTimeout(savedTimer.current);
    savedTimer.current = window.setTimeout(() => setSaved(false), 1800);
  };
  const current: VoiceSource | null = profile && profile.via !== "default" ? profile.source : null;
  const shown = source ?? current;
  const staff = presets?.staff ?? [];
  const pickedStaff = staffId ?? (profile?.id.startsWith("staff:") ? profile.id.slice(6) : (staff[0]?.id ?? ""));
  const samples = text
    .split(/\n\s*\n/)
    .map((s) => s.trim())
    .filter(Boolean);
  const canSave =
    !busy &&
    (shown === "staff"
      ? pickedStaff !== ""
      : shown === "custom"
        ? text.trim().length >= 3
        : shown === "samples"
          ? samples.length >= 3 && samples.length <= 10
          : false);
  const submit = async () => {
    if (!shown || !canSave) return;
    setBusy(true);
    const ok = await save(
      shown === "staff"
        ? { source: "staff", staff_id: pickedStaff }
        : shown === "custom"
          ? { source: "custom", description: text.trim() }
          : { source: "samples", samples },
    );
    if (ok) {
      setText("");
      flashSaved();
    }
    setBusy(false);
  };
  const labelOf = (s: VoiceSource) => presets?.sources.find((x) => x.source === s)?.label ?? s;
  return (
    <div className="aide-card agent-personality">
      <div className="aide-card-head">
        <h2 className="aide-card-title">Writing style</h2>
        <p className={`aide-saved${saved ? " show" : ""}`} role="status">
          {saved ? (
            <>
              <TIcon name="check" size={14} /> Saved
            </>
          ) : (
            ""
          )}
        </p>
      </div>
      <p className="aide-note">
        How Tom writes quote cover notes and chases.{" "}
        {profile
          ? `Now: ${profile.via === "default" ? "Default" : profile.label}. ${profile.style_notes.replace(/\*\*/g, "")}`
          : ""}
      </p>
      {!presets && !problem && <p className="empty">Loading…</p>}
      {presets && (
        <fieldset className="aide-choices" aria-busy={busy}>
          <legend className="aide-sr">Writing style</legend>
          {sourceOrder.map((s) => (
            <label key={s} className={`aide-choice${shown === s ? " on" : ""}`}>
              <input type="radio" name="agent-personality" checked={shown === s} onChange={() => setSource(s)} />
              <span className="aide-choice-text">
                <span className="aide-choice-label">{labelOf(s)}</span>
                <span className="aide-choice-line">
                  {s === "staff" ? `${SOURCE_LINES.staff} ${staff.length} staff members have at least ${presets.min_messages} messages.` : SOURCE_LINES[s]}
                </span>
              </span>
            </label>
          ))}
        </fieldset>
      )}
      {presets && (
        <div className="aide-sample" aria-live="polite">
          <img src={mascotUrl(slug)} alt="" width={32} height={32} />
          <div key={preview?.text ?? "none"} className="aide-sample-text">
            <p className="aide-sample-who">
              {previewing
                ? "Tom is writing an example cover note…"
                : preview
                  ? `Tom says, in the ${preview.voice.label} style (${preview.facts.machine_type}${preview.facts.from === "your_case" ? ", your case" : ", example facts"})`
                  : "Example cover note"}
            </p>
            <p className="aide-sample-line">{preview?.text ?? (previewing ? "" : "No preview yet.")}</p>
          </div>
        </div>
      )}
      {presets && shown && (
        <div className="aide-field">
          {shown === "staff" ? (
            <SettingsSelect
              label="Staff member to write like"
              value={pickedStaff}
              options={staff.map((m) => ({
                value: m.id,
                label: `${m.label}, ${m.branch}`,
              }))}
              onChange={setStaffId}
            />
          ) : (
            <textarea
              aria-label={shown === "custom" ? "The writing style, in your own words" : "Writing examples"}
              value={text}
              onChange={(e) => setText(e.target.value)}
              rows={shown === "samples" ? 8 : 4}
              maxLength={shown === "custom" ? 500 : 40000}
              placeholder={
                shown === "custom"
                  ? "For example: warm and brief, signs off with 'Bonne journée'"
                  : "Paste one text, leave a blank line, paste the next."
              }
            />
          )}
          <div className="agent-memory-add">
            <small>
              {shown === "custom"
                ? `${text.length} of 500`
                : shown === "samples"
                  ? `${samples.length} of 3 to 10 texts`
                  : ((m) => (m ? `${m.role}, ${m.message_count} messages` : ""))(staff.find((m) => m.id === pickedStaff))}
            </small>
            <button type="button" className="button button-glass" disabled={previewing || busy} onClick={() => void (canSave ? submit() : runPreview())}>
              Preview
            </button>
            <button type="button" className="button button-glass" disabled={!canSave} onClick={() => void submit()}>
              {busy ? "Saving…" : "Save"}
            </button>
          </div>
        </div>
      )}
      {problem && (
        <p className="problem" role="alert">
          {problem}
        </p>
      )}
    </div>
  );
}

export function YourPembleLive({ children }: { children?: React.ReactNode }) {
  const { names, ownerName, problem: nameProblem, save } = useAgentNames();
  const { mine, save: saveLook } = useYourPemble();
  const [picking, setPicking] = useState(false);
  const [pickProblem, setPickProblem] = useState<string | null>(null);
  const problem = pickProblem ?? nameProblem;
  const name = names?.agentName || AGENT_NAME;
  const cast = castFor(mine ? { character: mine.character } : null);
  // The picker works on a whole identity; only the name and the character are stored.
  const identity: AgentIdentity = {
    name,
    colour: "slate",
    character: cast.id,
    initials: name.slice(0, 1),
    personality: "warm",
    customPersonality: "",
    signOff: "",
    signOffPreview: "",
    voice: "",
    ownerName: ownerName ?? "",
    onlyOwnAddresses: false,
    ownAddresses: mine?.ownAddresses ?? [],
    updatedAt: 0,
  };
  const first = ownerName?.trim().split(/\s+/)[0];
  return (
    <section className="aide-page" aria-labelledby="your-agent-title">
      <header className="aide-hero">
        <img className="aide-hero-art" src={mascotUrl(cast.slug)} alt="" />
        <div className="aide-hero-copy">
          <h1 id="your-agent-title" className="aide-hero-name">
            {name}
          </h1>
          {mine?.pembleAddress && <p className="aide-hero-mail">{mine.pembleAddress}</p>}
          {first && (
            <p className="aide-hero-note">
              {mine?.createdAt ? `Made by ${ownerName} on ${madeOn(mine.createdAt)}` : `${first}'s AI employee`}
            </p>
          )}
          <div className="aide-hero-actions">
            <button type="button" className="aide-outline" onClick={() => setPicking(true)}>
              Change
            </button>
          </div>
        </div>
      </header>
      <div className="aide-form">
        <div className="aide-card">
          <h2 className="aide-card-title">Names</h2>
          {names ? (
            <>
              <NameField
                label="What you call your AI employee"
                value={names.agentName ?? ""}
                placeholder={AGENT_NAME}
                whenEmpty={`Left empty, your AI employee goes by ${AGENT_NAME}.`}
                onSave={(n) => save("agent", n)}
              />
              <NameField
                label="What your AI employee calls you"
                value={names.callName ?? ""}
                placeholder={first ?? "Your first name"}
                whenEmpty="Left empty, your AI employee uses your first name."
                onSave={(n) => save("call", n)}
              />
            </>
          ) : (
            <p className="empty">Loading…</p>
          )}
        </div>
        <Quiet>
          <PersonalityCard slug={cast.slug} />
        </Quiet>
        <MemoryCard />
      </div>
      <CharacterPicker
        identity={identity}
        email={mine?.pembleAddress ?? null}
        open={picking}
        onClose={() => setPicking(false)}
        onSaved={() => setPickProblem(null)}
        onProblem={setPickProblem}
        save={(patch) => saveLook(identity, patch)}
      />
      {children}
      {problem && (
        <p className="problem" role="alert">
          {problem}
        </p>
      )}
    </section>
  );
}
