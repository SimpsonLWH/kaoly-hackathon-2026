import { useEffect, useState } from "react";
import { castFor, mascotUrl } from "./agent-accent";
import { CharacterPicker } from "./agent-character";
import { COLOURS, isValidName, memoryScopeLabel, signOffPreview } from "./agent-helpers";
import { api } from "./api";
import { channelsApi } from "./channels-api";
import { TIcon } from "./glyphs";
import { isGone } from "./gone";
import { plainError } from "./request";
import { Switch } from "./settings-parts";
import { refresh, useStore } from "./store";
import type { AgentIdentity, Colour, Memory, Personality } from "./types";
import { Segmented } from "./ui";
import { useLater } from "./use-later";
import "./agent-settings.css";

// Settings → Your agent, the character and name up top, then cards for
// name and contact, personality, and what the agent can do. Only the fields Split has are shown.
// Saves only the fields that changed; the character is changed in the Change dialog.

function errorText(err: unknown): string {
  return plainError(err);
}

/** Your AI employee: its name and picture at the top, then whatever the page adds beneath (what it can do, when that page is on). */
export function YourAgent({ children }: { children?: React.ReactNode } = {}) {
  const [identity, setIdentity] = useState<AgentIdentity | null>(null);
  const [memories, setMemories] = useState<Memory[] | null>(null);
  const [email, setEmail] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const myName = useStore((s) => s.dashboard?.myName);
  const myEmail = useStore((s) => s.dashboard?.myEmail);

  useEffect(() => {
    api
      .agent()
      .then((r) => setIdentity(r.identity))
      .catch((err: unknown) => setProblem(errorText(err)));
    api
      .memories()
      .then((r) => setMemories(r.memories))
      .catch((err: unknown) => setProblem(errorText(err)));
    channelsApi
      .status()
      .then((s) => setEmail(s.email.enabled ? s.email.address : null))
      .catch(() => undefined);
  }, []);

  const character = identity ? castFor(identity) : null;
  // The owner's first name, for "Akshat's agent". Split doesn't keep the day the agent was made,
  // so the "since <date>" is left off rather than guessed.
  const owner = myName?.trim().split(/\s+/)[0];

  return (
    <section className="aide-page" aria-labelledby="your-agent-title">
      {identity && character && (
        <header className="aide-hero">
          <img className="aide-hero-art" src={mascotUrl(character.slug)} alt="" />
          <div className="aide-hero-copy">
            <h1 id="your-agent-title" className="aide-hero-name">
              {identity.name}
            </h1>
            {email && <p className="aide-hero-mail">{email}</p>}
            {owner && <p className="aide-hero-note">{owner}'s AI employee</p>}
            <div className="aide-hero-actions">
              <button type="button" className="aide-outline" onClick={() => setPickerOpen(true)}>
                <TIcon name="loop" size={16} /> Change
              </button>
            </div>
          </div>
        </header>
      )}
      {!identity && !problem && <p className="empty">Loading…</p>}
      {identity && (
        <CharacterPicker
          identity={identity}
          email={email}
          open={pickerOpen}
          onClose={() => setPickerOpen(false)}
          onSaved={setIdentity}
          onProblem={setProblem}
        />
      )}
      {identity && (
        <IdentityForm
          identity={identity}
          email={email}
          ownerEmail={myEmail ?? null}
          onSaved={setIdentity}
          onProblem={setProblem}
          moved={children != null && children !== false}
        />
      )}
      {children}
      <MemoryList memories={memories} onChange={setMemories} onProblem={setProblem} />
      {problem && (
        <p className="problem" role="alert">
          {problem}
        </p>
      )}
    </section>
  );
}

const PERSONALITY_OPTIONS: { value: Personality; label: string }[] = [
  { value: "direct", label: "Direct" },
  { value: "warm", label: "Warm" },
  { value: "concise", label: "Concise" },
  { value: "playful", label: "Playful" },
  { value: "formal", label: "Formal" },
  { value: "custom", label: "Custom" },
];

interface Draft {
  name: string;
  colour: Colour;
  personality: Personality;
  customPersonality: string;
  signOff: string;
  ownerName: string;
  voice: string;
  onlyOwnAddresses: boolean;
  ownAddresses: string;
}

const draftOf = (i: AgentIdentity): Draft => ({
  name: i.name,
  colour: i.colour,
  personality: i.personality,
  customPersonality: i.customPersonality,
  signOff: i.signOff,
  ownerName: i.ownerName,
  voice: i.voice,
  onlyOwnAddresses: i.onlyOwnAddresses,
  ownAddresses: i.ownAddresses.join(", "),
});

function IdentityForm({
  identity,
  email,
  ownerEmail,
  onSaved,
  onProblem,
  moved,
}: {
  identity: AgentIdentity;
  email: string | null;
  ownerEmail: string | null;
  onSaved: (i: AgentIdentity) => void;
  onProblem: (m: string | null) => void;
  /** What it can do is drawn below the form, so the form leaves out its own placeholder card for it. */
  moved?: boolean;
}) {
  const [draft, setDraft] = useState<Draft>(() => draftOf(identity));
  // What Split calls you when this field is empty: your sign-in first name, else your email's first word.
  const myName = useStore((s) => s.dashboard?.myName);
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);
  const later = useLater();
  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => setDraft((d) => ({ ...d, [key]: value }));

  const addresses = draft.ownAddresses
    .split(/[,\s]+/)
    .map((a) => a.trim())
    .filter(Boolean);
  const valid =
    isValidName(draft.name) &&
    draft.signOff.trim().length > 0 &&
    draft.customPersonality.length <= 400 &&
    addresses.length <= 10;
  const dirty = JSON.stringify(draftOf(identity)) !== JSON.stringify(draft);

  async function copyEmail() {
    if (!email) return;
    try {
      await navigator.clipboard.writeText(email);
      setCopied(true);
      later(() => setCopied(false), 1200);
    } catch {
      // The address is still on the page to select by hand.
    }
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!valid || !dirty) return;
    setSaving(true);
    onProblem(null);
    try {
      const patch: Record<string, unknown> = {};
      const before = draftOf(identity);
      if (draft.name !== before.name) patch.name = draft.name.trim();
      if (draft.colour !== before.colour) patch.colour = draft.colour;
      if (draft.personality !== before.personality) patch.personality = draft.personality;
      if (draft.customPersonality !== before.customPersonality) patch.customPersonality = draft.customPersonality;
      if (draft.signOff !== before.signOff) patch.signOff = draft.signOff.trim();
      if (draft.ownerName !== before.ownerName) patch.ownerName = draft.ownerName.trim();
      if (draft.voice !== before.voice) patch.voice = draft.voice.trim();
      if (draft.onlyOwnAddresses !== before.onlyOwnAddresses) patch.onlyOwnAddresses = draft.onlyOwnAddresses;
      if (draft.ownAddresses !== before.ownAddresses) patch.ownAddresses = addresses;
      onSaved((await api.saveAgent(patch as Parameters<typeof api.saveAgent>[0])).identity);
      // The name you go by shows in the menus and threads: read it back now, not at the next poll.
      if ("ownerName" in patch) void refresh();
    } catch (err) {
      onProblem(errorText(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="aide-form" onSubmit={save}>
      <div className="aide-card">
        <h2 className="aide-card-title">Name and contact details</h2>
        <input
          className="aide-input aide-mono"
          aria-label="Name"
          value={draft.name}
          onChange={(e) => set("name", e.target.value)}
          maxLength={24}
          aria-invalid={!isValidName(draft.name)}
        />

        {email && (
          <div className="aide-field">
            <span className="aide-label">Your AI employee's email</span>
            <div className="aide-mailbox">
              <div className="aide-mailbox-row">
                <span className="aide-mono aide-mailbox-address">{email}</span>
                <button
                  type="button"
                  className="aide-icon"
                  aria-label={copied ? "Copied" : "Copy your AI employee's email address"}
                  title="Copy"
                  onClick={() => void copyEmail()}
                >
                  <TIcon name={copied ? "tick" : "copy"} size={18} />
                </button>
              </div>
              <p className="aide-mailbox-note">
                Your AI employee will only respond to incoming email from{" "}
                {ownerEmail ? (
                  <strong>
                    {[ownerEmail, ...identity.ownAddresses.filter((a) => a !== ownerEmail.toLowerCase())].join(", ")}
                  </strong>
                ) : (
                  "your own addresses"
                )}{" "}
                and your trusted contacts.
              </p>
            </div>
          </div>
        )}

        <div className="aide-switch-row">
          <div className="aide-switch-text">
            <span className="aide-switch-title">Only answer my own addresses</span>
            <span className="aide-switch-detail">
              Take instructions only from mail sent from your addresses. Add any others you send from below.
            </span>
          </div>
          <span className="aide-switch-state" aria-hidden="true">
            {draft.onlyOwnAddresses ? "On" : "Off"}
          </span>
          <Switch
            label="Only answer my own addresses"
            on={draft.onlyOwnAddresses}
            onChange={(on) => set("onlyOwnAddresses", on)}
          />
        </div>

        <label className="aide-field">
          <span className="aide-label">Your other addresses</span>
          <input
            className="aide-input aide-mono"
            value={draft.ownAddresses}
            onChange={(e) => set("ownAddresses", e.target.value)}
            placeholder="you@example.com"
          />
        </label>

        <fieldset className="aide-colours">
          <legend>Colour</legend>
          {COLOURS.map((c) => (
            <button
              key={c}
              type="button"
              className="aide-swatch"
              aria-label={c}
              aria-pressed={draft.colour === c}
              style={{ background: `var(--agent-${c})` }}
              onClick={() => set("colour", c)}
            />
          ))}
        </fieldset>
      </div>

      <div className="aide-card">
        <h2 className="aide-card-title">Personality</h2>
        <div className="aide-field">
          <span>Choose a preset</span>
          <Segmented
            id="agent-personality"
            value={draft.personality}
            options={PERSONALITY_OPTIONS}
            onChange={(v) => set("personality", v)}
          />
        </div>
        {draft.personality === "custom" && (
          <label className="aide-field">
            <span>Your personality, in your own words</span>
            <textarea
              value={draft.customPersonality}
              onChange={(e) => set("customPersonality", e.target.value)}
              rows={5}
              maxLength={400}
            />
          </label>
        )}
        <label className="aide-field">
          <span>Voice</span>
          <input value={draft.voice} onChange={(e) => set("voice", e.target.value)} maxLength={40} />
          <small>A free-text note for how it sounds. Kaoly doesn't offer a voice list yet.</small>
        </label>
        <label className="aide-field">
          <span>What should {draft.name} call you?</span>
          <input
            value={draft.ownerName}
            onChange={(e) => set("ownerName", e.target.value)}
            maxLength={40}
            placeholder={identity.ownerName.trim() ? undefined : myName}
          />
          <small>Kaoly shows you by this name everywhere, and {draft.name} calls you by it.</small>
        </label>
        <label className="aide-field">
          <span>Sign-off</span>
          <input value={draft.signOff} onChange={(e) => set("signOff", e.target.value)} maxLength={200} />
          <small>
            Use {"{agent}"} for its name and {"{owner}"} for yours. Preview:{" "}
            {signOffPreview(draft.signOff, draft.name, draft.ownerName.trim() || myName || "")}
          </small>
        </label>
      </div>

      {!moved && (
        <div className="aide-card">
          <h2 className="aide-card-title">What your AI employee can do</h2>
          <p className="aide-note">Tool permissions aren't set here yet. Your connected apps are in Powers.</p>
        </div>
      )}

      <div className="aide-actions">
        <button type="submit" className="button button-primary" disabled={!valid || !dirty || saving}>
          {saving ? "Saving…" : "Save"}
        </button>
      </div>
    </form>
  );
}

function MemoryList({
  memories,
  onChange,
  onProblem,
}: {
  memories: Memory[] | null;
  onChange: (m: Memory[]) => void;
  onProblem: (m: string | null) => void;
}) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    const t = text.trim();
    if (!t || !memories) return;
    setBusy(true);
    onProblem(null);
    try {
      const { memory } = await api.addMemory(t);
      onChange([...memories, memory]);
      setText("");
    } catch (err) {
      onProblem(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    if (!memories) return;
    onProblem(null);
    try {
      await api.deleteMemory(id);
      onChange(memories.filter((m) => m.id !== id));
    } catch (err) {
      // Already forgotten elsewhere: that's what was asked for.
      if (isGone(err)) onChange(memories.filter((m) => m.id !== id));
      else onProblem(errorText(err));
    }
  }

  return (
    <div className="aide-card agent-memory">
      <h2 className="aide-card-title">Memory</h2>
      <p className="row-detail">
        Things your AI employee remembers for you. Ask it in a chat to remember or forget something, or add one here.
      </p>
      {memories === null && <p className="empty">Loading…</p>}
      {memories?.length === 0 && <p className="empty">Nothing saved yet.</p>}
      {memories && memories.length > 0 && (
        <ul className="agent-memories">
          {memories.map((m) => (
            <li key={m.id} className="agent-memory-row">
              <span className="agent-memory-text">{m.text}</span>
              <span className="row-detail">{memoryScopeLabel(m.scope)}</span>
              <button
                type="button"
                className="text-action"
                aria-label={`Delete memory: ${m.text}`}
                onClick={() => void remove(m.id)}
              >
                Delete
              </button>
            </li>
          ))}
        </ul>
      )}
      <form className="agent-memory-add" onSubmit={add}>
        <input
          aria-label="Something to remember"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="For example: always CC finance on refunds"
          maxLength={500}
        />
        <button type="submit" className="button button-glass" disabled={busy || !text.trim() || !memories}>
          Remember
        </button>
      </form>
    </div>
  );
}
