import { useState } from "react";
import { powers } from "./powers-api";
import {
  draftToForm,
  formProblem,
  formToInput,
  MODE_HELP,
  POLICY_LABELS,
  type RoutineForm,
  toolLabel,
  triggerText,
} from "./powers-logic";
import { errorText, Problem, Switch } from "./powers-parts";
import type { Routine, RoutineMode, SaveResult, ToolPolicy } from "./powers-types";
import { go } from "./router";
import { Button, Segmented } from "./ui";

// A routine: the builder (describe, review the draft, save), the detail page (fields, On/Off,
// runs, versions, delete) and the run view. Nothing saves until the owner confirms it.

export function RoutineFormFields({ form, onChange }: { form: RoutineForm; onChange: (next: RoutineForm) => void }) {
  return (
    <div className="powers-form">
      <label className="powers-field">
        <span>Name</span>
        <input value={form.name} maxLength={80} onChange={(e) => onChange({ ...form, name: e.target.value })} />
      </label>
      <label className="powers-field">
        <span>What it's for</span>
        <textarea
          rows={3}
          value={form.goal}
          maxLength={2000}
          onChange={(e) => onChange({ ...form, goal: e.target.value })}
        />
      </label>
      <div className="powers-field" role="group" aria-label="Mode">
        <span>Mode</span>
        <Segmented<RoutineMode>
          id="powers-mode"
          value={form.mode}
          options={[
            { value: "auto", label: "Auto" },
            { value: "human", label: "Human in the loop" },
          ]}
          onChange={(mode) => onChange({ ...form, mode })}
        />
        <p className="powers-help">{MODE_HELP[form.mode]}</p>
      </div>
      <div className="powers-field" role="group" aria-label="Tool policies">
        <span>Tools</span>
        {Object.keys(form.tools).length ? (
          Object.entries(form.tools).map(([tool, policy]) => (
            <label key={tool} className="powers-tool">
              <span>{toolLabel(tool)}</span>
              <select
                value={policy}
                onChange={(e) => onChange({ ...form, tools: { ...form.tools, [tool]: e.target.value as ToolPolicy } })}
              >
                {(Object.keys(POLICY_LABELS) as ToolPolicy[]).map((p) => (
                  <option key={p} value={p}>
                    {POLICY_LABELS[p]}
                  </option>
                ))}
              </select>
            </label>
          ))
        ) : (
          <p className="powers-help">This routine uses no tools.</p>
        )}
      </div>
      <div className="powers-field">
        <span>When</span>
        <ul className="powers-plain">
          {form.triggers.map((t) => (
            <li key={t.id}>{triggerText(t)}</li>
          ))}
        </ul>
      </div>
    </div>
  );
}

/** bare: the switch alone, with no On/Off words (routine rows). The state is still in its label. */
export function EnableControl({
  routine,
  onChanged,
  bare = false,
}: {
  routine: Routine;
  onChanged: () => void;
  bare?: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  async function setEnabled(enabled: boolean) {
    setBusy(true);
    setProblem(null);
    try {
      await powers.setEnabled(routine.id, enabled);
      onChanged();
    } catch (err) {
      setProblem(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  async function flip(next: boolean) {
    if (!next) {
      await setEnabled(false);
      return;
    }
    await setEnabled(true);
  }

  return (
    <div className="powers-enable">
      <div className="powers-enable-row">
        <Switch
          on={routine.enabled}
          label={`${routine.name} is ${routine.enabled ? "on" : "off"}`}
          disabled={busy}
          onChange={(on) => void flip(on)}
        />
        {!bare && <span className="row-detail">{routine.enabled ? "On" : "Off"}</span>}
      </div>
      <Problem text={problem} />
    </div>
  );
}

/** Describe it, review the draft, edit what's needed, then save. */
export function RoutineBuilder({ onDone }: { onDone: () => void }) {
  const [phase, setPhase] = useState<"describe" | "review" | "saved">("describe");
  const [text, setText] = useState("");
  const [form, setForm] = useState<RoutineForm | null>(null);
  const [saved, setSaved] = useState<SaveResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  async function draft() {
    const words = text.trim();
    if (!words) return;
    setBusy(true);
    setProblem(null);
    try {
      const { draft: next } = await powers.draft(words);
      setForm(draftToForm(next));
      setPhase("review");
    } catch (err) {
      setProblem(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  async function save() {
    if (!form) return;
    const missing = formProblem(form);
    if (missing) return setProblem(missing);
    setBusy(true);
    setProblem(null);
    try {
      const result = await powers.saveRoutine(formToInput(form));
      setSaved(result);
      setPhase("saved");
    } catch (err) {
      setProblem(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  if (phase === "saved" && saved) {
    return (
      <div className="powers-builder">
        <h2>Saved</h2>
        <p className="lead">{saved.routine.name} is saved and switched off. Turn it on when you're ready.</p>
        {saved.webhookSecret && (
          <div className="powers-secret">
            <p>Copy this key now. It is shown once and can't be found again.</p>
            <code>{saved.webhookSecret}</code>
            {saved.webhookPath && (
              <>
                <p className="row-detail">Another app can start this routine. Keep the address and key private.</p>
                <details>
                  <summary>Show details</summary>
                  <p className="row-detail">Address: {saved.webhookPath}. Send the key as x-routine-secret.</p>
                </details>
              </>
            )}
            <Button
              kind="glass"
              onClick={() => {
                void navigator.clipboard?.writeText(saved.webhookSecret ?? "").then(
                  () => setCopied(true),
                  () => setCopied(false),
                );
              }}
            >
              {copied ? "Copied" : "Copy key"}
            </Button>
          </div>
        )}
        <div className="powers-actions">
          <Button kind="primary" onClick={() => go({ name: "routine", id: saved.routine.id })}>
            Open routine
          </Button>
          <Button kind="glass" onClick={onDone}>
            All routines
          </Button>
        </div>
      </div>
    );
  }

  if (phase === "review" && form) {
    return (
      <div className="powers-builder">
        <h2>Check the draft</h2>
        <p className="lead">Change anything that's off. Nothing is saved until you save it.</p>
        <div className="powers-card">
          <RoutineFormFields form={form} onChange={setForm} />
          <Problem text={problem} />
          <div className="powers-actions">
            <Button kind="primary" disabled={busy} onClick={() => void save()}>
              {busy ? "Saving…" : "Save routine"}
            </Button>
            <Button kind="glass" disabled={busy} onClick={() => setPhase("describe")}>
              Change the words
            </Button>
            <Button kind="text" disabled={busy} onClick={onDone}>
              Cancel
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="powers-builder">
      <h2>New routine</h2>
      <p className="lead">
        Say what it should do, in your own words. Pemblo drafts the steps, and you check them before anything is saved.
      </p>
      <div className="powers-card">
        <label className="powers-field">
          <span>What should it do?</span>
          <textarea
            rows={4}
            maxLength={2000}
            value={text}
            placeholder="Each weekday at 7:30, summarise the mail I got overnight and put it in a doc."
            onChange={(e) => setText(e.target.value)}
          />
        </label>
        <Problem text={problem} />
        <div className="powers-actions">
          <Button kind="primary" disabled={busy || !text.trim()} onClick={() => void draft()}>
            {busy ? "Drafting…" : "Draft it"}
          </Button>
          <Button kind="text" onClick={onDone}>
            Cancel
          </Button>
        </div>
      </div>
    </div>
  );
}
