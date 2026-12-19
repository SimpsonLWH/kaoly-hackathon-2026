import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { api } from "./api";
import { plainError } from "./request";
import { applyPatch, DAY_INITIAL, DAY_NAME, numberIn } from "./settings-model";
import { type Settings, type SettingsPatch, WEEKDAYS, type Weekday } from "./types";
import { Icon } from "./ui";

// The pieces the Settings sections share: the document's state, and the rows, groups and
// controls they're laid out with.

export type SchedulingPatch = NonNullable<SettingsPatch["scheduling"]>;

export function errorText(err: unknown): string {
  return plainError(err);
}

export interface SettingsState {
  doc: Settings | null;
  problem: string | null;
  /** Shows the change straight away, saves it, and puts the server's answer in place. */
  save: (patch: SettingsPatch) => void;
}

// Each change shows at once. Only the newest save's answer is kept, so a slow reply to an old
// change can't undo a newer one. A failed save is reported and the document is reloaded.
// `load` false skips reading the settings document: the pages that are on today don't use it.
export function useSettings(load = true): SettingsState {
  const [doc, setDoc] = useState<Settings | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const latest = useRef(0);

  useEffect(() => {
    if (!load) return;
    let live = true;
    api
      .settings()
      .then((s) => live && setDoc(s))
      .catch((err: unknown) => live && setProblem(errorText(err)));
    return () => {
      live = false;
    };
  }, [load]);

  const save = useCallback((patch: SettingsPatch) => {
    const mine = ++latest.current;
    setDoc((d) => (d ? applyPatch(d, patch) : d));
    setProblem(null);
    api
      .saveSettings(patch)
      .then((s) => {
        if (mine === latest.current) setDoc(s);
      })
      .catch((err: unknown) => {
        if (mine !== latest.current) return;
        setProblem(errorText(err));
        api
          .settings()
          .then((s) => latest.current === mine && setDoc(s))
          .catch(() => {});
      });
  }, []);

  return { doc, problem, save };
}

export function Switch(props: { label: string; on: boolean; onChange: (on: boolean) => void; disabled?: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={props.on}
      aria-label={props.label}
      className={`switch${props.on ? " on" : ""}`}
      disabled={props.disabled}
      onClick={() => props.onChange(!props.on)}
    >
      <span className="switch-knob" aria-hidden="true" />
    </button>
  );
}

/** A labelled setting: the words on the left, the control on the right; stacked on a phone. */
export function Row(props: {
  label: string;
  detail?: string;
  stacked?: boolean;
  /** Names the row for the page's own chat, which scrolls to it and lights it when it changes. */
  rowId?: string;
  flash?: boolean;
  /** A small glyph before the words, for rows that stand for a thing (an action, an account). */
  icon?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div
      className={`settings-row${props.stacked ? " stacked" : ""}${props.flash ? " flash" : ""}`}
      data-row={props.rowId}
    >
      {props.icon && (
        <span className="settings-row-icon" aria-hidden="true">
          {props.icon}
        </span>
      )}
      <div className="settings-row-text">
        <span className="settings-label">{props.label}</span>
        {props.detail && <span className="row-detail">{props.detail}</span>}
      </div>
      <div className="settings-control">{props.children}</div>
    </div>
  );
}

/** A titled card of rows, with an optional line under it. */
export function Group(props: { title: string; foot?: string; children: ReactNode }) {
  return (
    <section className="settings-group" aria-label={props.title}>
      <h3 className="settings-group-title">{props.title}</h3>
      <div className="settings-card">{props.children}</div>
      {props.foot && <p className="settings-foot">{props.foot}</p>}
    </section>
  );
}

/** A number typed in: committed on blur or Return, put back when it isn't a number in range. */
export function NumberInput(props: {
  label: string;
  value: number;
  min: number;
  max: number;
  whole?: boolean;
  unit?: string;
  onCommit: (n: number) => void;
}) {
  const { value, min, max, whole, onCommit } = props;
  const [draft, setDraft] = useState(String(value));
  useEffect(() => setDraft(String(value)), [value]);
  const commit = () => {
    const n = numberIn(draft, min, max, whole);
    if (n === null) {
      setDraft(String(value));
      return;
    }
    if (n !== value) onCommit(n);
  };
  return (
    <span className="settings-number">
      <input
        aria-label={props.label}
        inputMode="decimal"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur();
        }}
      />
      {props.unit && <span className="settings-unit">{props.unit}</span>}
    </span>
  );
}

/** Text typed in, saved when the field loses focus. Empty text is put back, unless allowed. */
export function TextInput(props: {
  label: string;
  value: string;
  max: number;
  allowEmpty?: boolean;
  placeholder?: string;
  onCommit: (v: string) => void;
}) {
  const [draft, setDraft] = useState(props.value);
  useEffect(() => setDraft(props.value), [props.value]);
  const commit = () => {
    const v = draft.trim();
    if (v === props.value) return;
    if (!v && !props.allowEmpty) {
      setDraft(props.value);
      return;
    }
    props.onCommit(v);
  };
  return (
    <input
      className="settings-text"
      aria-label={props.label}
      placeholder={props.placeholder}
      maxLength={props.max}
      value={draft}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === "Enter") e.currentTarget.blur();
      }}
    />
  );
}

/** A clock time, from the browser's time picker. Only a whole time is sent. */
export function TimeInput(props: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <input
      type="time"
      className="settings-time"
      aria-label={props.label}
      value={props.value}
      onChange={(e) => {
        if (/^\d\d:\d\d$/.test(e.target.value)) props.onChange(e.target.value);
      }}
    />
  );
}

/** The days, as seven round letters. Pressed letters are on. */
export function DayPicker(props: { label: string; value: Weekday[]; onChange: (days: Weekday[]) => void }) {
  return (
    <div className="day-picker" role="group" aria-label={props.label}>
      {WEEKDAYS.map((d) => {
        const on = props.value.includes(d);
        return (
          <button
            key={d}
            type="button"
            aria-pressed={on}
            aria-label={DAY_NAME[d]}
            title={DAY_NAME[d]}
            className={`day-chip${on ? " on" : ""}`}
            onClick={() => props.onChange(WEEKDAYS.filter((x) => (x === d ? !on : props.value.includes(x))))}
          >
            {DAY_INITIAL[d]}
          </button>
        );
      })}
    </div>
  );
}

export function RemoveButton(props: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      className="icon-button settings-remove"
      aria-label={props.label}
      title={props.label}
      onClick={props.onClick}
    >
      <Icon name="close" size={16} />
    </button>
  );
}
