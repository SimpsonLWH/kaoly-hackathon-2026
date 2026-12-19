import { useEffect, useRef, useState } from "react";
import { CONVEX_URL } from "./data/backend";
import { useGoogleAccounts } from "./data/connections";
import { type TriggerKind, useTriggerKinds, useWebhook, useWebhookActions } from "./data/routine-advanced";
import { type RoutinePage, useRoutinePage, useRoutinePageActions } from "./data/routine-page";
import { askConfirm, toast } from "./dialogs";
import { TIcon } from "./glyphs";
import { LoadBoundary } from "./load-boundary";
import { PowersFrame } from "./powers-frame";
import { Empty, errorText, Problem, Switch } from "./powers-parts";
import { go } from "./router";
import {
  blankForm,
  configFromForm,
  DAY_CHOICES,
  FORM_KINDS,
  formFromTrigger,
  formProblem,
  hasFields,
  isWholeKept,
  offsetOptions,
  SCOPE_CHOICES,
  SCOPE_HELP,
  type TriggerForm,
  webhookUrl,
  withTrigger,
} from "./routine-advanced-model";
import { triggerWords, whenText } from "./routine-page-model";
import { Button, Segmented } from "./ui";

// A routine's Advanced page (docs/specs/step-4-routines.md 12.3; parity rows 11.16, 11.17, 11.38, 11.31): when it runs (the trigger list
// and the picker), which accounts it may use, and the web address other apps can call. The tools are on their own page (Choose what
// asks first). Each change saves as a new version, so the page's Versions list shows it and nothing is lost.

const zoneHere = () => Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";

export function RoutineAdvanced({ id }: { id: string }) {
  const page = useRoutinePage(id);
  const actions = useRoutinePageActions(id);
  const kinds = useTriggerKinds();
  const accounts = useGoogleAccounts();
  const [saving, setSaving] = useState(false);
  // The page's data as it was when a save finished: the form stays shut until a fresh read replaces it, so the next save never uses a stale version.
  const [stale, setStale] = useState<unknown>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [accountProblem, setAccountProblem] = useState<string | null>(null);
  // Chosen accounts being ticked before the first save (the backend wants the scope and at least one account together).
  const [draft, setDraft] = useState<string[] | null>(null);
  const headRef = useRef<HTMLHeadingElement>(null);
  // Which trigger the form is on: a number is that trigger, "new" is a trigger being added.
  const [editing, setEditing] = useState<{ at: number | "new"; form: TriggerForm } | null>(null);

  const back = (
    <button type="button" className="rd-back" onClick={() => go({ name: "routine", id })}>
      <TIcon name="arrowRight" size={16} className="rd-back-arrow" /> Back to the routine
    </button>
  );
  const data = page.data;
  const busy = saving || (stale !== null && stale === data);
  if (!data) {
    return (
      <PowersFrame lit="routines">
        <div className="powers-page rd-page">
          {back}
          <Problem text={page.error} />
          {!page.error && <p className="empty">Loading…</p>}
        </div>
      </PowersFrame>
    );
  }

  async function change(
    changes: Parameters<typeof actions.save>[1],
    done?: string,
    where: "triggers" | "accounts" = "triggers",
  ) {
    const fail = where === "accounts" ? setAccountProblem : setProblem;
    setSaving(true);
    setProblem(null);
    setAccountProblem(null);
    try {
      await actions.save(data?.currentVersion ?? 0, changes);
      if (done) toast(done);
      return true;
    } catch (err) {
      fail(errorText(err));
      return false;
    } finally {
      // Read again on a refusal too: it may mean the routine changed somewhere else.
      setStale(data);
      page.reload();
      setSaving(false);
    }
  }

  const triggers = data.triggers.map((t: any) => ({
    kind: t.kind,
    config: t.config as Record<string, unknown>,
    accountIds: t.accountIds,
  }));
  const offered = (kinds ?? []).filter((k) => FORM_KINDS.includes(k.kind));
  const label = (kind: string) => kinds?.find((k) => k.kind === kind)?.label ?? kind;
  const closeEditor = () => {
    setEditing(null);
    setProblem(null);
    headRef.current?.focus();
  };
  const usable = (accounts ?? []).filter((a) => a.status === "active" || a.status === "needs_reconnect");

  async function saveForm() {
    if (!editing) return;
    const missing = formProblem(editing.form);
    if (missing) return setProblem(missing);
    const next = configFromForm(editing.form);
    const list = withTrigger(triggers, editing.at === "new" ? null : editing.at, next);
    if (await change({ triggers: list as RoutinePage["triggers"] }, "Saved.")) closeEditor();
  }

  async function remove(at: number) {
    const only = triggers.length === 1;
    const ok = await askConfirm({
      title: "Remove this trigger?",
      body: only ? "The routine will only run when you run it." : "The routine stops starting this way.",
      confirmLabel: "Remove",
      danger: true,
    });
    if (ok) await change({ triggers: withTrigger(triggers, at, null) as RoutinePage["triggers"] }, "Removed.");
  }

  return (
    <PowersFrame lit="routines">
      <div className="powers-page rd-page">
        {back}
        <header className="rd-head">
          <h1 className="rd-title">{data.name}</h1>
          <p className="rd-goal">Advanced: when it runs, which accounts it may use and how other apps can start it.</p>
        </header>

        <section className="powers-card">
          <div className="powers-section-head">
            <h2 ref={headRef} tabIndex={-1}>
              When it runs
            </h2>
            {!editing && offered.length > 0 && (
              <Button
                kind="glass"
                disabled={busy}
                onClick={() => setEditing({ at: "new", form: blankForm("", zoneHere()) })}
              >
                Add a trigger
              </Button>
            )}
          </div>
          {triggers.length === 0 && !editing ? (
            <Empty line="It only runs when you run it." />
          ) : (
            <ul className="powers-list">
              {triggers.map((t: any, i: any) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: a version's triggers are a fixed list that can repeat a kind
                <li key={i} className="powers-list-item">
                  <span>
                    <span className="row-title">{triggerWords(t)}</span>
                    <span className="row-detail">{label(t.kind)}</span>
                  </span>
                  {FORM_KINDS.includes(t.kind) && (
                    <span className="powers-actions">
                      {hasFields(t.kind) && !isWholeKept(formFromTrigger(t, zoneHere())) && (
                        <Button
                          kind="glass"
                          disabled={busy || editing !== null}
                          onClick={() => setEditing({ at: i, form: formFromTrigger(t, zoneHere()) })}
                        >
                          Edit
                        </Button>
                      )}
                      <Button kind="text" disabled={busy || editing !== null} onClick={() => void remove(i)}>
                        Remove
                      </Button>
                    </span>
                  )}
                </li>
              ))}
            </ul>
          )}
          {editing && (
            <TriggerEditor
              form={editing.form}
              kinds={offered}
              adding={editing.at === "new"}
              busy={busy}
              onChange={(form) => setEditing({ at: editing.at, form })}
              onSave={() => void saveForm()}
              onCancel={closeEditor}
            />
          )}
          <Problem text={problem ?? page.error} />
        </section>

        <section className="powers-card">
          <h2>Accounts</h2>
          <p className="powers-help">{SCOPE_HELP[data.accountScope]}</p>
          <Segmented
            id="rd-scope"
            label="Accounts"
            value={draft ? "selected" : data.accountScope}
            options={SCOPE_CHOICES.map((c) => ({ ...c }))}
            onChange={(scope) => {
              if (scope === "selected") {
                if (data.accountScope !== "selected") setDraft(usable.map((a) => a._id));
                return;
              }
              setDraft(null);
              if (scope !== data.accountScope)
                void change({ accountScope: scope, accountIds: [] }, undefined, "accounts");
            }}
          />
          {(draft || data.accountScope === "selected") && (
            <ul className="powers-list">
              {usable.map((a) => {
                const ticked = draft ?? data.accountIds;
                const on = ticked.includes(a._id);
                return (
                  <li key={a._id} className="powers-tool">
                    <span className="row-title">{a.accountEmail}</span>
                    <Switch
                      on={on}
                      disabled={busy}
                      label={`Use ${a.accountEmail}`}
                      onChange={(next) => {
                        const ids = next ? [...ticked, a._id] : ticked.filter((x: any) => x !== a._id);
                        if (draft) setDraft(ids);
                        else void change({ accountIds: ids }, undefined, "accounts");
                      }}
                    />
                  </li>
                );
              })}
            </ul>
          )}
          {draft && (
            <div className="powers-actions">
              <Button
                kind="primary"
                disabled={busy || draft.length === 0}
                onClick={async () => {
                  if (await change({ accountScope: "selected", accountIds: draft }, "Saved.", "accounts"))
                    setDraft(null);
                }}
              >
                Use these accounts
              </Button>
              <Button kind="glass" disabled={busy} onClick={() => setDraft(null)}>
                Cancel
              </Button>
            </div>
          )}
          <Problem text={accountProblem} />
        </section>

        {kinds?.some((k) => k.kind === "webhook") && (
          <LoadBoundary>
            <WebhookPanel id={id} />
          </LoadBoundary>
        )}

        <section className="powers-card">
          <h2>Tools</h2>
          <p className="powers-help">
            Choose which steps ask you first, which follow your usual settings and which just go ahead.
          </p>
          <div className="powers-actions">
            <Button kind="glass" onClick={() => go({ name: "routine-tools", id })}>
              Choose what asks first
            </Button>
          </div>
        </section>
      </div>
    </PowersFrame>
  );
}

function TriggerEditor(props: {
  form: TriggerForm;
  kinds: TriggerKind[];
  adding: boolean;
  busy: boolean;
  onChange: (form: TriggerForm) => void;
  onSave: () => void;
  onCancel: () => void;
}) {
  const { form, onChange } = props;
  const kind = form.kind;
  const kept = isWholeKept(form);
  const box = useRef<HTMLDivElement>(null);
  // Move the keyboard into the form when it opens.
  useEffect(() => {
    box.current?.querySelector<HTMLElement>("select, input, textarea")?.focus();
  }, []);
  return (
    <div ref={box} className="powers-form" role="group" aria-label={props.adding ? "New trigger" : "Edit trigger"}>
      {props.adding && (
        <label className="powers-tool">
          <span>Starts when</span>
          <select
            value={kind}
            onChange={(e) => onChange({ ...blankForm(e.target.value, form.zone), kind: e.target.value })}
          >
            <option value="" disabled>
              Choose…
            </option>
            {props.kinds.map((k) => (
              <option key={k.kind} value={k.kind}>
                {k.label}
              </option>
            ))}
          </select>
        </label>
      )}
      {props.adding && props.kinds.find((k) => k.kind === kind)?.description && (
        <p className="powers-help">{props.kinds.find((k) => k.kind === kind)?.description}</p>
      )}
      {kind === "schedule" && !kept && (
        <>
          <label className="powers-field">
            <span>At these times (24-hour, like 08:00 or 08:00, 17:30)</span>
            <input value={form.times} onChange={(e) => onChange({ ...form, times: e.target.value })} />
          </label>
          <div className="powers-field" role="group" aria-label="Days">
            <span>On these days</span>
            <span className="powers-actions">
              {DAY_CHOICES.map((d) => {
                const on = form.days.includes(d.day);
                return (
                  <button
                    key={d.day}
                    type="button"
                    className={`button button-${on ? "primary" : "glass"}`}
                    aria-pressed={on}
                    onClick={() =>
                      onChange({ ...form, days: on ? form.days.filter((x) => x !== d.day) : [...form.days, d.day] })
                    }
                  >
                    {d.label}
                  </button>
                );
              })}
            </span>
          </div>
          <p className="powers-help">Times are in {form.zone.replace(/_/g, " ")}.</p>
        </>
      )}
      {kept && <p className="powers-help">This one repeats through the day. Change it by asking in chat.</p>}
      {(kind === "calendar_start" || kind === "calendar_end") && (
        <label className="powers-tool">
          <span>Runs</span>
          <select
            value={form.offsetMinutes}
            onChange={(e) => onChange({ ...form, offsetMinutes: Number(e.target.value) })}
          >
            {offsetOptions(kind, form.offsetMinutes).map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </label>
      )}
      {kind === "conditional_incoming_email" && (
        <label className="powers-field">
          <span>Which emails should start it?</span>
          <textarea
            rows={3}
            maxLength={500}
            value={form.criteria}
            onChange={(e) => onChange({ ...form, criteria: e.target.value })}
          />
        </label>
      )}
      {[
        "incoming_email",
        "conditional_incoming_email",
        "outgoing_email",
        "calendar_start",
        "calendar_end",
        "calendar_changed",
        "calendar_rsvp",
      ].includes(kind) && (
        <label className="powers-field">
          <span>
            {kind === "outgoing_email"
              ? "Only mail to these people (addresses or domains, blank for anyone)"
              : kind.startsWith("calendar")
                ? "Only events with these guests (addresses or domains, blank for any)"
                : "Only mail from these people (addresses or domains, blank for anyone)"}
          </span>
          <input value={form.people} onChange={(e) => onChange({ ...form, people: e.target.value })} />
        </label>
      )}
      <div className="powers-actions">
        <Button kind="primary" disabled={props.busy || !kind} onClick={props.onSave}>
          {props.busy ? "Saving…" : "Save"}
        </Button>
        <Button kind="glass" disabled={props.busy} onClick={props.onCancel}>
          Cancel
        </Button>
      </div>
    </div>
  );
}

/** The web address other apps call to start this routine. The key is shown once, when it is made. */
function WebhookPanel({ id }: { id: string }) {
  const hook = useWebhook(id, false);
  const actions = useWebhookActions(id);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [shown, setShown] = useState<string | null>(null);

  async function attempt(work: () => Promise<{ path: string | null } | null | undefined>) {
    setBusy(true);
    setProblem(null);
    try {
      const result = await work();
      setShown(result?.path ? webhookUrl(result.path, CONVEX_URL) : null);
    } catch (err) {
      setProblem(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="powers-card">
      <div className="powers-section-head">
        <h2>Start it from another app</h2>
        {hook && (
          <Switch
            on={hook.on}
            disabled={busy}
            label="Let another app start this routine"
            onChange={(on) => void attempt(on ? actions.enable : actions.disable)}
          />
        )}
      </div>
      <p className="powers-help">
        Another app can start this routine. Anyone with the address can start it, so keep it private.
      </p>
      {shown && (
        <div className="powers-secret">
          <p>Copy this address now. It is shown once and can't be found again.</p>
          <code>{shown}</code>
          <Button
            kind="glass"
            onClick={() => {
              void navigator.clipboard?.writeText(shown).then(
                () => toast("Copied."),
                () => toast("Couldn't copy. Select the address and copy it."),
              );
            }}
          >
            Copy address
          </Button>
        </div>
      )}
      {hook?.on && (
        <>
          <p className="row-detail">{hook.lastHitAt ? `Last used ${whenText(hook.lastHitAt)}.` : "Not used yet."}</p>
          <div className="powers-actions">
            <Button
              kind="glass"
              disabled={busy}
              onClick={async () => {
                const ok = await askConfirm({
                  title: "Make a new address?",
                  body: "The old address stops working at once.",
                  confirmLabel: "Make a new address",
                });
                if (ok) void attempt(actions.rotate);
              }}
            >
              Make a new address
            </Button>
          </div>
        </>
      )}
      <Problem text={problem} />
    </section>
  );
}
