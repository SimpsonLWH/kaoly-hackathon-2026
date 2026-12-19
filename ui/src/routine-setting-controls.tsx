import { useState } from "react";
import { cleanEmail } from "./shared/routineSettings";
import { usePeople } from "./data/people";
import { useOwnCalendars } from "./data/routine-settings";
import { askConfirm } from "./dialogs";
import { enabled } from "./features";
import { Empty, Switch } from "./powers-parts";
import { go } from "./router";
import {
  blankLabel,
  calendarRows,
  type LabelRule,
  labelsOf,
  limitProblem,
  listFromText,
  stringsOf,
  textFromList,
  toggled,
} from "./routine-setting-model";
import { Button } from "./ui";

// The edit form's controls for the settings that are lists (docs/specs/step-4-routines.md section 3; parity rows 11.46, 11.47, 11.49,
// 11.50). Each takes the held value and gives back the whole new value; the page saves it with the rest of the form.

type Setting = {
  id: string;
  label: string;
  help: string | null;
  maxItems?: number | null;
  options: { value: string; label: string }[] | null;
};
type Props = { setting: Setting; value: unknown; busy: boolean; onChange: (value: unknown) => void };

/** Many short items, one per line. */
export function StringListControl({ setting, value, onChange }: Props) {
  // The text is kept here so a new line the owner just typed isn't swallowed before the next word.
  const [text, setText] = useState(textFromList(value));
  return (
    <div className="powers-field">
      <span>{setting.label}</span>
      <textarea
        aria-label={setting.label}
        rows={4}
        value={text}
        placeholder="One per line"
        onChange={(e) => {
          setText(e.target.value);
          onChange(listFromText(e.target.value));
        }}
      />
      {setting.help && <p className="powers-help">{setting.help}</p>}
      <LimitNote setting={setting} count={listFromText(text).length} />
    </div>
  );
}

/** Says so while a list is over its limit, so the owner sees it before pressing Save. */
function LimitNote({ setting, count }: { setting: Setting; count: number }) {
  const note = limitProblem(setting.label, count, setting.maxItems);
  return note ? (
    <p className="powers-help" role="status">
      {note}
    </p>
  ) : null;
}

/** A few fixed choices, any number ticked. */
export function MultiSelectControl({ setting, value, busy, onChange }: Props) {
  const picked = stringsOf(value);
  return (
    <div className="powers-field" role="group" aria-label={setting.label}>
      <span>{setting.label}</span>
      {(setting.options ?? []).map((o) => (
        <div key={o.value} className="powers-tool">
          <span>{o.label}</span>
          <Switch
            on={picked.includes(o.value)}
            disabled={busy}
            label={o.label}
            onChange={(on) => onChange(toggled(picked, o.value, on))}
          />
        </div>
      ))}
      {setting.help && <p className="powers-help">{setting.help}</p>}
    </div>
  );
}

/** The owner's calendars, ticked. None ticked means every calendar that is switched on. */
export function CalendarsControl({ setting, value, busy, onChange }: Props) {
  const calendars = useOwnCalendars();
  const picked = stringsOf(value);
  const rows = calendarRows(calendars ?? [], picked);
  return (
    <div className="powers-field" role="group" aria-label={setting.label}>
      <span>{setting.label}</span>
      {calendars === undefined ? (
        <p className="empty">Loading…</p>
      ) : rows.length === 0 ? (
        <Empty line="No calendars are connected yet." />
      ) : (
        rows.map((c) => (
          <div key={c.id} className="powers-tool">
            <span>{c.name}</span>
            <Switch
              on={picked.includes(c.id)}
              disabled={busy}
              label={c.name}
              onChange={(on) => onChange(toggled(picked, c.id, on))}
            />
          </div>
        ))
      )}
      {setting.help && <p className="powers-help">{setting.help}</p>}
      <LimitNote setting={setting} count={picked.length} />
    </div>
  );
}

/** Labels for mail: a name, the rule in the owner's words, and whether the mail is archived too. */
export function LabelsControl({ setting, value, busy, onChange }: Props) {
  const labels = labelsOf(value);
  const set = (i: number, patch: Partial<LabelRule>) =>
    onChange(labels.map((l, at) => (at === i ? { ...l, ...patch } : l)));
  return (
    <div className="powers-field" role="group" aria-label={setting.label}>
      <span>{setting.label}</span>
      {labels.map((l, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: label rows have no id and are only added or removed at the end or by position
        <div key={i} className="powers-form">
          <label className="powers-field">
            <span>Name</span>
            <input value={l.name} maxLength={200} onChange={(e) => set(i, { name: e.target.value })} />
          </label>
          <label className="powers-field">
            <span>Which mail gets it</span>
            <textarea rows={3} value={l.rule} onChange={(e) => set(i, { rule: e.target.value })} />
          </label>
          <div className="powers-tool">
            <span>Also archive it</span>
            <Switch
              on={l.autoArchive}
              disabled={busy}
              label={`Archive mail labelled ${l.name || "this label"}`}
              onChange={(on) => set(i, { autoArchive: on })}
            />
          </div>
          <div className="powers-actions">
            <Button kind="text" disabled={busy} onClick={() => onChange(labels.filter((_, at) => at !== i))}>
              Remove this label
            </Button>
          </div>
        </div>
      ))}
      <div className="powers-actions">
        <Button kind="glass" disabled={busy} onClick={() => onChange([...labels, blankLabel()])}>
          Add a label
        </Button>
      </div>
      {setting.help && <p className="powers-help">{setting.help}</p>}
      <LimitNote setting={setting} count={labels.length} />
    </div>
  );
}

/** A setting that needs another account: the way to connect it. It holds no value. */
export function ConnectControl({ setting }: Props) {
  return (
    <div className="powers-tool">
      <span>{setting.label}</span>
      <Button
        kind="glass"
        onClick={async () => {
          if (
            await askConfirm({
              title: "Leave this page?",
              body: "Changes you haven't saved will be lost.",
              confirmLabel: "Leave",
            })
          )
            go({ name: "settings", section: "connected-accounts" });
        }}
      >
        Connect
      </Button>
    </div>
  );
}

/** People by email: search the ones the owner knows, add them, take them off. Without the people search it is a plain list of emails. */
export function PeopleControl({ setting, value, busy, onChange }: Props) {
  const picked = stringsOf(value);
  const [typed, setTyped] = useState("");
  const searching = enabled("people-search");
  const { matches } = usePeople(searching, typed, picked);
  const [problem, setProblem] = useState<string | null>(null);
  const add = (text: string) => {
    const e = cleanEmail(text);
    if (e === null) {
      setProblem("That doesn't look like an email address.");
      return;
    }
    setProblem(null);
    if (!picked.includes(e)) onChange([...picked, e]);
    setTyped("");
  };
  return (
    <div className="powers-field" role="group" aria-label={setting.label}>
      <span>{setting.label}</span>
      {picked.map((email) => (
        <div key={email} className="powers-tool">
          <span>{email}</span>
          <Button disabled={busy} onClick={() => onChange(picked.filter((p) => p !== email))}>
            Remove
          </Button>
        </div>
      ))}
      <input
        aria-label={`Add to ${setting.label}`}
        value={typed}
        placeholder={searching ? "Name or email" : "Email"}
        onChange={(e) => {
          setTyped(e.target.value);
          setProblem(null);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            add(typed);
          }
        }}
      />
      {problem && (
        <p className="powers-help" role="status">
          {problem}
        </p>
      )}
      {(typed.trim() ? matches : []).slice(0, 5).map((m) => (
        <div key={m.email} className="powers-tool">
          <span>{m.name ? `${m.name} (${m.email})` : m.email}</span>
          <Button disabled={busy} onClick={() => add(m.email)}>
            Add
          </Button>
        </div>
      ))}
      {setting.help && <p className="powers-help">{setting.help}</p>}
      <LimitNote setting={setting} count={picked.length} />
    </div>
  );
}
