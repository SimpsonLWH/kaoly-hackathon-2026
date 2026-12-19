import { Component, type ReactNode, useEffect, useRef, useState } from "react";
import { castFor, mascotUrl } from "./agent-accent";
import { CharacterPicker } from "./agent-character";
import "./agent-settings.css";
import { useAgentNames } from "./data/agent-names";
import { useMemoryNotes } from "./data/memory-notes";
import { useMemoryUpkeep } from "./data/memory-upkeep";
import { type PersonalityChoice, usePersonality } from "./data/personality";
import { madeOn, useYourPemble } from "./data/your-pemble";
import { TIcon } from "./glyphs";
import { Switch } from "./settings-parts";
import { AGENT_NAME } from "./thread-panel-model";
import type { AgentIdentity } from "./types";

// Settings → Your AI employee, live: its picture and name, the address it writes from, what to call you, then whatever the page puts under
// them (what it can do). Only what is stored is here: the two names, the character, its address, your own addresses and what it
// remembers for you. Personality comes back with its own storage, so it is not drawn.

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
        Things your AI employee remembers for you. Ask it in a chat to remember or forget something, or add one here.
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

/** The overnight upkeep of what your AI employee knows about you: on by default, and one switch to pause it. */
function UpkeepCard() {
  const { paused, problem, setPaused } = useMemoryUpkeep();
  return (
    <div className="aide-card agent-upkeep">
      <h2 className="aide-card-title">Keep my story up to date</h2>
      <p className="row-detail">
        Each night your AI employee tidies your story, your goals and what it knows about your people. Turn this off to pause
        that. Anything you asked it to forget stays forgotten either way.
      </p>
      <Switch
        label="Keep my story up to date"
        on={paused === false}
        disabled={paused === null}
        onChange={(on) => void setPaused(!on)}
      />
      {problem && (
        <p className="problem" role="alert">
          {problem}
        </p>
      )}
    </div>
  );
}

// The same news in each voice, so the choice is heard and not only read.
const PERSONALITIES: { value: PersonalityChoice; label: string; line: string; sample: string }[] = [
  {
    value: "warm",
    label: "Warm",
    line: "Friendly and encouraging.",
    sample: "Your lab report is due Thursday, and you've got this. I've blocked Wednesday evening so it's easy.",
  },
  {
    value: "direct",
    label: "Direct",
    line: "Straight to the point, no padding.",
    sample: "Lab report due Thursday. I've blocked Wednesday evening.",
  },
  {
    value: "concise",
    label: "Concise",
    line: "As few words as it takes.",
    sample: "Lab report: Thursday. Wednesday evening blocked.",
  },
  {
    value: "playful",
    label: "Playful",
    line: "Light, with a little humour.",
    sample: "Lab report due Thursday, so Wednesday evening is officially yours. Blocked it.",
  },
  {
    value: "formal",
    label: "Formal",
    line: "Polite and professional.",
    sample: "Your lab report is due on Thursday. I have reserved Wednesday evening for it.",
  },
  { value: "custom", label: "In your own words", line: "Describe how you want it to sound.", sample: "" },
];

/** How your AI employee sounds: pick a style, or write your own. A pick is saved at once. */
function PersonalityCard({ slug }: { slug: string }) {
  const { settings, problem, pick, saveCustom } = usePersonality();
  const [text, setText] = useState<string | null>(null);
  const [opened, setOpened] = useState(false);
  const [busy, setBusy] = useState(false);
  // The style you are pointing at or have tabbed to, for the sample line; it falls back to the chosen one.
  const [peek, setPeek] = useState<PersonalityChoice | null>(null);
  // "Saved" shows for a moment after a change goes through.
  const [saved, setSaved] = useState(false);
  const savedTimer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(savedTimer.current), []);
  const flashSaved = () => {
    setSaved(true);
    window.clearTimeout(savedTimer.current);
    savedTimer.current = window.setTimeout(() => setSaved(false), 1800);
  };
  const chosen = settings?.personality;
  const max = settings?.customMaxChars ?? 400;
  const words = text ?? settings?.customText ?? "";
  const shown: PersonalityChoice = peek ?? (opened ? "custom" : (chosen ?? "warm"));
  const shownLabel = shown === "custom" ? "Your words" : (PERSONALITIES.find((p) => p.value === shown)?.label ?? "");
  const sampleFor = (value: PersonalityChoice) =>
    value === "custom"
      ? words.trim()
        ? `\u201C${words.trim()}\u201D`
        : null
      : PERSONALITIES.find((p) => p.value === value)?.sample;
  // The box for your own words shows while that is the choice, or once you have asked for it and not saved yet.
  const writing = chosen === "custom" || opened;
  const checked = (value: PersonalityChoice) => (value === "custom" ? writing : chosen === value && !opened);
  const choose = async (value: PersonalityChoice) => {
    if (busy || !settings || checked(value)) return;
    setBusy(true);
    if (value === "custom") {
      setOpened(true);
      // Words you saved before come back with one press; with none saved, the box opens and waits for you.
      if (settings.customText && (await pick("custom"))) flashSaved();
    } else {
      setOpened(false);
      setText(null);
      if (await pick(value)) flashSaved();
    }
    setBusy(false);
  };
  return (
    <div className="aide-card agent-personality">
      <div className="aide-card-head">
        <h2 className="aide-card-title">Personality</h2>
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
      <p className="aide-note">How your AI employee sounds when it talks and writes for you.</p>
      {!settings && <p className="empty">Loading…</p>}
      {settings && (
        <fieldset className="aide-choices" aria-busy={busy}>
          <legend className="aide-sr">Personality</legend>
          {PERSONALITIES.map((p) => (
            <label
              key={p.value}
              className={`aide-choice${checked(p.value) ? " on" : ""}`}
              onMouseEnter={() => setPeek(p.value)}
              onMouseLeave={() => setPeek(null)}
              onFocus={() => setPeek(p.value)}
              onBlur={() => setPeek(null)}
            >
              <input
                type="radio"
                name="agent-personality"
                checked={checked(p.value)}
                onChange={() => void choose(p.value)}
              />
              <span className="aide-choice-text">
                <span className="aide-choice-label">{p.label}</span>
                <span className="aide-choice-line">{p.line}</span>
              </span>
            </label>
          ))}
        </fieldset>
      )}
      {settings && (
        <div className="aide-sample" aria-live="polite">
          <img src={mascotUrl(slug)} alt="" width={32} height={32} />
          <div key={shown} className="aide-sample-text">
            <p className="aide-sample-who">
              {shownLabel} {peek && peek !== chosen ? "would say" : "says"}
            </p>
            <p className="aide-sample-line">{sampleFor(shown) ?? "Tell me how you want me to sound, and I will."}</p>
          </div>
        </div>
      )}
      {settings && writing && (
        <div className="aide-field">
          <textarea
            aria-label="Your personality, in your own words"
            value={words}
            onChange={(e) => setText(e.target.value)}
            rows={4}
            maxLength={max}
            placeholder="For example: calm and brief, and never uses exclamation marks"
          />
          <div className="agent-memory-add">
            <small>
              {words.length} of {max}
            </small>
            <button
              type="button"
              className="button button-glass"
              disabled={busy || words.trim() === (settings.customText ?? "")}
              onClick={async () => {
                setBusy(true);
                if (await saveCustom(words)) {
                  setText(null);
                  setOpened(false);
                  flashSaved();
                }
                setBusy(false);
              }}
            >
              Save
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
        <Quiet>
          <UpkeepCard />
        </Quiet>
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
