import { useState } from "react";
import type { Id } from "./backend/data-model";
import { useRoutineAddress } from "./data/routine-email";
import {
  type Delivery,
  type RoutinePage,
  type SettingView,
  useRoutinePage,
  useRoutinePageActions,
  useRoutineSpend,
  useRoutineVersions,
  useRunCalls,
} from "./data/routine-page";
import { useReadRoutineResults, useRoutineRuns } from "./data/routine-runs";
import { askConfirm, toast } from "./dialogs";
import { enabled, routeEnabled } from "./features";
import { TIcon } from "./glyphs";
import { LoadBoundary } from "./load-boundary";
import { NeedsGo } from "./needs-go";
import { PopupMenu } from "./popup-menu";
import { PowersFrame } from "./powers-frame";
import { updatedText } from "./powers-logic";
import { RoutineLook } from "./powers-look";
import { Empty, errorText, Problem, Switch } from "./powers-parts";
import { go } from "./router";
import { RoutineMemories } from "./routine-memories";
import {
  deliveryWords,
  durationWords,
  plainOutput,
  runStatus,
  settingsToSave,
  shownNow,
  spendWords,
  startedBy,
  TEXT_AVAILABLE,
  triggerWords,
  whatItDoes,
  whenText,
} from "./routine-page-model";
import { RoutineRecipients } from "./routine-recipients";
import {
  CalendarsControl,
  ConnectControl,
  LabelsControl,
  MultiSelectControl,
  PeopleControl,
  StringListControl,
} from "./routine-setting-controls";
import { CONTROL_TYPES, dropUnoffered, readyEdits, shownValue } from "./routine-setting-model";
import { Button, Segmented } from "./ui";
import { useLater } from "./use-later";

// One routine's page, live: what it does, when it runs, where the result goes, its settings and tools,
// its runs and its versions. The owner's own routine only. Changes save at once or on Save changes.

const MODES = [
  { value: "auto", label: "Auto" },
  { value: "ask_first", label: "Ask first" },
] as const;
const CHANNELS = [
  { value: "inbox", label: "Inbox" },
  { value: "email", label: "Email" },
  { value: "text", label: "Text" },
] as const;

type Draft = {
  name: string;
  mode: "auto" | "ask_first";
  delivery: Delivery;
  settings: Record<string, unknown>;
};

export function RoutineDetail({ id }: { id: string }) {
  const page = useRoutinePage(id);
  const actions = useRoutinePageActions(id);
  const [editing, setEditing] = useState<Draft | null>(null);
  const [openRun, setOpenRun] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const data = page.data;
  if (!data) {
    return (
      <PowersFrame lit="routines">
        <div className="powers-page rd-page">
          <button type="button" className="rd-back" onClick={() => go({ name: "powers", tab: "routines" })}>
            <TIcon name="arrowRight" size={16} className="rd-back-arrow" /> All routines
          </button>
          <Problem text={page.error} />
          {!page.error && <p className="empty">Loading…</p>}
        </div>
      </PowersFrame>
    );
  }

  async function attempt(work: () => Promise<unknown>, done?: () => void) {
    setBusy(true);
    setProblem(null);
    try {
      await work();
      done?.();
    } catch (err) {
      setProblem(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  const save = () =>
    editing &&
    attempt(
      () => {
        const ready = readyEdits((data as RoutinePage).settings, editing.settings);
        if ("problem" in ready) throw new Error(ready.problem);
        return actions.save((data as RoutinePage).currentVersion, {
          name: editing.name.trim(),
          mode: editing.mode,
          delivery: editing.delivery,
          ...(Object.keys(ready.edits).length
            ? {
                settings: dropUnoffered(
                  (data as RoutinePage).settings,
                  settingsToSave((data as RoutinePage).settings, ready.edits),
                ),
              }
            : {}),
        });
      },
      () => {
        setEditing(null);
        page.reload();
        toast("Saved.");
      },
    );

  const run = () =>
    attempt(async () => {
      const r = await actions.run();
      toast(r.queued ? (r.message ?? "Waiting for your earlier runs.") : "Started. It will show under Runs.");
    });

  const remove = async () => {
    const ok = await askConfirm({
      title: `Delete ${data.name}?`,
      body: "Its runs and versions go too. This can't be undone.",
      confirmLabel: "Delete routine",
      danger: true,
    });
    if (ok)
      await attempt(
        () => actions.remove(),
        () => go({ name: "powers", tab: "routines" }),
      );
  };

  const startEdit = () =>
    setEditing({
      name: data.name,
      mode: data.mode,
      delivery: data.delivery,
      settings: {},
    });

  return (
    <PowersFrame lit="routines">
      <div className="powers-page rd-page">
        <button type="button" className="rd-back" onClick={() => go({ name: "powers", tab: "routines" })}>
          <TIcon name="arrowRight" size={16} className="rd-back-arrow" /> All routines
        </button>
        <header className="rd-head">
          <RoutineLook
            routine={{
              id,
              name: data.name,
              look: data.icon && data.color ? { icon: data.icon, color: data.color } : undefined,
            }}
            onPick={async (look) => {
              await actions.setLook(look);
              page.reload();
            }}
            onSaved={() => undefined}
          />
          <div className="rd-title-row">
            <h1 className="rd-title">{data.name}</h1>
            <div className="rd-enable">
              <div className="powers-enable-row">
                <Switch
                  on={data.enabled}
                  label={`${data.name} is ${data.enabled ? "on" : "off"}`}
                  disabled={busy}
                  onChange={(on) =>
                    void attempt(
                      () => actions.setEnabled(on),
                      () => page.reload(),
                    )
                  }
                />
                <span className="row-detail">{data.enabled ? "On" : "Off"}</span>
              </div>
            </div>
          </div>
          {data.description && <p className="rd-goal">{data.description}</p>}
          {data.state === "paused" || data.state === "needs_attention" ? (
            <p className="powers-help">{data.pausedReason ?? "This routine is paused."}</p>
          ) : null}
          <div className="rd-actions">
            {data.enabled && (
              <button type="button" className="rd-run" disabled={busy} onClick={() => void run()}>
                <TIcon name="play" size={16} /> Run
              </button>
            )}
            <button type="button" className="rd-share" onClick={() => go({ name: "routine-advanced", id })}>
              Advanced
            </button>
            {routeEnabled({ name: "routine-help" }) && (
              <button type="button" className="rd-share" onClick={() => go({ name: "routine-help" })}>
                How routines are written
              </button>
            )}
            <PopupMenu
              label="More routine actions"
              triggerClass="rd-more"
              align="start"
              trigger={<TIcon name="more" size={16} />}
              groups={[{ rows: [{ label: "Delete routine", danger: true, onSelect: () => void remove() }] }]}
            />
          </div>
        </header>

        {data.updateReady && (
          <section className="powers-card" role="note">
            <h2>A newer version is ready</h2>
            <p className="row-detail">
              It needs more access than the version you have. Yours keeps running until you update.
            </p>
            <div className="powers-actions">
              <Button
                kind="glass"
                disabled={busy}
                onClick={() =>
                  void attempt(async () => {
                    if (!(await actions.update())) throw new Error("That routine is already up to date.");
                    page.reload();
                    toast("Updated.");
                  })
                }
              >
                Update
              </Button>
            </div>
          </section>
        )}

        {data.missingConnections.length > 0 && (
          <section className="powers-card" role="note">
            <h2>Needs a connection</h2>
            <ul className="powers-list">
              {data.missingConnections.map((m: any) => (
                <li key={`${m.provider}-${m.connect}`} className="row-detail">
                  Connect {m.connect} for this routine to run.
                </li>
              ))}
            </ul>
            <div className="powers-actions">
              <Button kind="glass" onClick={() => go({ name: "settings", section: "connected-accounts" })}>
                Connected accounts
              </Button>
            </div>
          </section>
        )}

        <section className="powers-card">
          <div className="powers-section-head">
            <h2>What it does</h2>
            {!editing && (
              <Button kind="glass" onClick={startEdit}>
                Edit
              </Button>
            )}
          </div>
          {editing ? (
            <EditForm data={data} draft={editing} busy={busy} onChange={setEditing} />
          ) : (
            <>
              <p className="rd-instructions">{whatItDoes(data.triggers, data.tools, data.description)}</p>
              <dl className="powers-fields">
                <dt>Approvals</dt>
                <dd>
                  {data.mode === "ask_first"
                    ? "Asks first, every time"
                    : "Auto: asks only before it sends or changes things"}
                </dd>
                <dt>Sent to</dt>
                <dd>{deliveryWords(data.delivery)}</dd>
                {data.settings
                  .filter((s: any) => s.visible)
                  .map((s: any) =>
                    s.type === "agent_email" ? (
                      <AddressRow key={s.id} routineId={id} label={s.label} />
                    ) : (
                      <SettingRow key={s.id} setting={s} />
                    ),
                  )}
              </dl>
            </>
          )}
          {editing && (
            <div className="powers-actions">
              <Button kind="primary" disabled={busy || !editing.name.trim()} onClick={() => void save()}>
                {busy ? "Saving…" : "Save changes"}
              </Button>
              <Button kind="glass" disabled={busy} onClick={() => setEditing(null)}>
                Cancel
              </Button>
            </div>
          )}
          <Problem text={problem ?? page.error} />
        </section>

        <section className="powers-card">
          <h2>When it runs</h2>
          {data.triggers.length === 0 ? (
            <Empty line="It only runs when you run it." />
          ) : (
            <ul className="powers-list">
              {data.triggers.map((t: any, i: any) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: a version's triggers are a fixed list that can repeat a kind
                <li key={i} className="row-title">
                  {triggerWords(t)}
                </li>
              ))}
            </ul>
          )}
        </section>

        <RoutineRecipients routineId={id as Id<"routines">} />

        {data.tools.length > 0 && (
          <section className="powers-card">
            <div className="powers-section-head">
              <h2>Tools</h2>
              {enabled("routine-tools") && (
                <Button kind="glass" onClick={() => go({ name: "routine-tools", id })}>
                  Choose what asks first
                </Button>
              )}
            </div>
            <ul className="powers-list">
              {data.tools.map((t: any) => (
                <li key={t.tool} className="powers-tool">
                  <span className="row-title">{t.title}</span>
                  <span className="row-detail">
                    {t.mode === "ask"
                      ? "Asks first"
                      : t.mode === "auto"
                        ? "As usual"
                        : t.mode === "trusted"
                          ? "Asks unless trusted"
                          : "Just does it"}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}

        <LoadBoundary>
          <RunsSection
            id={id}
            openRun={openRun}
            setOpenRun={setOpenRun}
            onRun={data.enabled ? () => void run() : null}
          />
          <RoutineMemories routineId={id} />
          <VersionsSection id={id} />
        </LoadBoundary>
      </div>
    </PowersFrame>
  );
}

// The routine's own email address, read-only, with a way to copy it. Nothing is drawn while it has none.
function AddressRow({ routineId, label }: { routineId: string; label: string }) {
  const address = useRoutineAddress(routineId);
  const [copied, setCopied] = useState(false);
  const later = useLater();
  if (!address) return null;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(address);
      setCopied(true);
      later(() => setCopied(false), 1600);
    } catch {
      toast("Couldn't copy. Select the address and copy it.");
    }
  };
  return (
    <>
      <dt>{label}</dt>
      <dd>
        {address}{" "}
        <Button kind="secondary" onClick={copy}>
          {copied ? "Copied" : "Copy"}
        </Button>
      </dd>
    </>
  );
}

function SettingRow({ setting }: { setting: SettingView }) {
  const shown = shownValue(setting.type, setting.value, setting.options);
  return (
    <>
      <dt>{setting.label}</dt>
      <dd>{shown || "Not set"}</dd>
    </>
  );
}

function EditForm({
  data,
  draft,
  busy,
  onChange,
}: {
  data: RoutinePage;
  draft: Draft;
  busy: boolean;
  onChange: (d: Draft) => void;
}) {
  const toggleChannel = (c: "inbox" | "email" | "text") => {
    const has = draft.delivery.channels.includes(c);
    const channels = has ? draft.delivery.channels.filter((x: any) => x !== c) : [...draft.delivery.channels, c];
    onChange({ ...draft, delivery: { ...draft.delivery, channels } });
  };
  const shown = shownNow(data.settings, draft.settings);
  const heldValue = (s: SettingView) => (s.id in draft.settings ? draft.settings[s.id] : s.value);
  const setValue = (s: SettingView, value: unknown) =>
    onChange({ ...draft, settings: { ...draft.settings, [s.id]: value } });
  return (
    <div className="powers-form">
      <label className="powers-field">
        <span>Name</span>
        <input value={draft.name} maxLength={80} onChange={(e) => onChange({ ...draft, name: e.target.value })} />
      </label>
      <div className="powers-field">
        <span>Approvals</span>
        <Segmented
          id="rd-mode"
          label="Approvals"
          value={draft.mode}
          options={MODES.map((m) => ({ ...m }))}
          onChange={(mode) => onChange({ ...draft, mode })}
        />
      </div>
      <div className="powers-field" role="group" aria-label="Sent to">
        <span>Sent to</span>
        {CHANNELS.filter((c) => TEXT_AVAILABLE || c.value !== "text").map((c) => (
          <div key={c.value} className="powers-tool">
            <span>{c.label}</span>
            <Switch
              on={draft.delivery.channels.includes(c.value)}
              disabled={busy}
              label={`Send to ${c.label}`}
              onChange={() => toggleChannel(c.value)}
            />
          </div>
        ))}
        <div className="powers-tool">
          <span>Only if there is something to say</span>
          <Switch
            on={draft.delivery.onlyIfSomething}
            disabled={busy}
            label="Only if there is something to say"
            onChange={(on) => onChange({ ...draft, delivery: { ...draft.delivery, onlyIfSomething: on } })}
          />
        </div>
      </div>
      {data.settings
        .filter((s: any) => shown.has(s.id) && CONTROL_TYPES.has(s.type))
        .map((s: any) => {
          const list = { setting: s, value: heldValue(s), busy, onChange: (v: unknown) => setValue(s, v) };
          if (s.type === "string_list") return <StringListControl key={s.id} {...list} />;
          if (s.type === "multi_select") return <MultiSelectControl key={s.id} {...list} />;
          if (s.type === "calendars") return <CalendarsControl key={s.id} {...list} />;
          if (s.type === "label_config") return <LabelsControl key={s.id} {...list} />;
          if (s.type === "people") return <PeopleControl key={s.id} {...list} />;
          if (s.type === "connect") return <ConnectControl key={s.id} {...list} />;
          return s.type === "toggle" ? (
            <div key={s.id} className="powers-tool">
              <span>{s.label}</span>
              <Switch on={heldValue(s) === true} disabled={busy} label={s.label} onChange={(on) => setValue(s, on)} />
            </div>
          ) : s.type === "select" ? (
            <label key={s.id} className="powers-tool">
              <span>{s.label}</span>
              <select value={String(heldValue(s) ?? "")} onChange={(e) => setValue(s, e.target.value)}>
                {(s.options ?? []).map((o: any) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <div key={s.id} className="powers-field">
              <span>{s.label}</span>
              {s.type === "text" ? (
                <input
                  aria-label={s.label}
                  value={String(heldValue(s) ?? "")}
                  onChange={(e) => setValue(s, e.target.value)}
                />
              ) : (
                <textarea
                  aria-label={s.label}
                  rows={4}
                  value={String(heldValue(s) ?? "")}
                  onChange={(e) => setValue(s, e.target.value)}
                />
              )}
              {s.help && <p className="powers-help">{s.help}</p>}
            </div>
          );
        })}
    </div>
  );
}

function RunsSection(props: {
  id: string;
  openRun: string | null;
  setOpenRun: (id: string | null) => void;
  onRun: (() => void) | null;
}) {
  const runs = useRoutineRuns(props.id);
  useReadRoutineResults(props.id);
  const spend = useRoutineSpend(props.id);
  return (
    <section className="powers-card">
      <h2>Runs</h2>
      {spend && spend.runs > 0 && <p className="powers-help">{spendWords(spend)}</p>}
      {props.openRun ? (
        <RunCalls
          runId={props.openRun}
          row={runs?.find((r) => r.runId === props.openRun)}
          onBack={() => props.setOpenRun(null)}
        />
      ) : runs === null ? (
        <p className="empty">Loading…</p>
      ) : runs.length === 0 ? (
        props.onRun ? (
          <Empty line="No runs yet. Run it now to see what it does." action="Run" onAction={props.onRun} />
        ) : (
          <Empty line="No runs yet. Turn it on to let it run." />
        )
      ) : (
        <ul className="powers-list">
          {runs.map((r) => (
            <li key={r.runId}>
              <button type="button" className="powers-list-row" onClick={() => props.setOpenRun(r.runId)}>
                <span className="row-title">
                  {runStatus(r.status, r.unsent)} · {whenText(r.startedAt)}
                </span>
                <span className="row-detail">
                  {[startedBy(r.trigger, r.test), durationWords(r.durationMs), r.summary].filter(Boolean).join(" · ")}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function RunCalls(props: {
  runId: string;
  row:
    | {
        status: string;
        startedAt: number;
        trigger: string;
        test: boolean;
        summary: string | null;
        unsent?: string | null;
        threadId?: string | null;
      }
    | undefined;
  onBack: () => void;
}) {
  const calls = useRunCalls(props.runId);
  return (
    <div className="powers-subview">
      <div className="powers-section-head">
        <h3>
          {props.row ? `${runStatus(props.row.status, props.row.unsent)} · ${whenText(props.row.startedAt)}` : "Run"}
        </h3>
        <Button kind="glass" onClick={props.onBack}>
          Back to runs
        </Button>
      </div>
      {props.row?.summary && <p className="row-detail">{props.row.summary}</p>}
      {props.row?.status === "waiting_approval" && props.row.threadId && (
        <NeedsGo agent="This routine" threadId={props.row.threadId} />
      )}
      {calls === null ? (
        <p className="empty">Loading…</p>
      ) : calls.length === 0 ? (
        <p className="powers-help">It made no calls.</p>
      ) : (
        <ol className="powers-log">
          {calls.map((c) => (
            <li key={c.toolUseId}>
              <span>
                {c.title}
                {c.inputSummary.length > 0 ? ` · ${c.inputSummary.join(", ")}` : ""}
                {c.status === "waiting" ? " · waiting" : c.status === "error" ? " · did not work" : ""}
              </span>
              {c.output && plainOutput(c.output) && <pre className="powers-output">{plainOutput(c.output)}</pre>}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

function VersionsSection({ id }: { id: string }) {
  const history = useRoutineVersions(id);
  return (
    <section className="powers-card">
      <h2>Versions</h2>
      {history === null ? (
        <p className="empty">Loading…</p>
      ) : history.versions.length === 0 ? (
        <Empty line="Versions show up here after the first save." />
      ) : (
        <ul className="powers-list">
          {history.versions.map((v: any) => (
            <li key={v.version} className="powers-list-item">
              <span>
                <span className="row-title">
                  Version {v.version}
                  {v.current ? " · current" : ""}
                </span>
                <span className="row-detail">
                  {[v.changeSummary, updatedText(v.createdAt, Date.now()), `${v.runs} run${v.runs === 1 ? "" : "s"}`]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
