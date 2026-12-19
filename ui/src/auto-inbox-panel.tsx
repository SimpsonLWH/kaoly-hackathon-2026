import { useState } from "react";
import { type AutoInbox, type AutoInboxLabel, type AutoInboxPatch, useAutoInbox } from "./data/auto-inbox";
import { connectionCalls, useGoogleAccounts } from "./data/connections";
import { toast } from "./dialogs";
import { accountRow } from "./google-connections-model";
import { errorText, Group, Row, Switch, TextInput } from "./settings-parts";
import { SettingsSelect } from "./settings-select";

// The settings of the ready-made Auto-inbox routine (docs/specs/step-3-email-calendar.md, 9.1). Each change is saved as it is made.
// Not here: letting Pemblo add calendar events, finishing drafts without asking, and copying your Pemble on scheduling drafts. Nothing
// behind them yet.

const COLORS: { value: string; label: string }[] = [
  { value: "#4986e7", label: "Blue" },
  { value: "#a4c2f4", label: "Light blue" },
  { value: "#16a766", label: "Green" },
  { value: "#43d692", label: "Light green" },
  { value: "#fad165", label: "Yellow" },
  { value: "#ffad47", label: "Orange" },
  { value: "#fb4c2f", label: "Red" },
  { value: "#f691b3", label: "Pink" },
  { value: "#a479e2", label: "Purple" },
  { value: "#999999", label: "Grey" },
];

const REPLIES = [
  { value: "important", label: "Important mail" },
  { value: "all", label: "All mail" },
  { value: "off", label: "Off" },
];

export function AutoInboxPanel() {
  const { settings, save } = useAutoInbox();
  const accounts = useGoogleAccounts();
  const [busy, setBusy] = useState(false);

  if (!settings) return <p className="empty">Loading…</p>;

  const change = async (patch: AutoInboxPatch) => {
    setBusy(true);
    try {
      await save(patch);
    } catch (err) {
      toast(errorText(err));
    } finally {
      setBusy(false);
    }
  };
  const setLabel = (id: string, next: Partial<AutoInboxLabel>) =>
    change({ labels: settings.labels.map((l) => (l.id === id ? { ...l, ...next } : l)) });

  const needs = (accounts ?? []).map(accountRow).filter((r) => r.needsMorePermission);
  const allow = async (via: (typeof needs)[number]) => {
    try {
      window.location.assign(await connectionCalls.start(via.morePermissionVia, via.id));
    } catch (err) {
      toast(errorText(err));
    }
  };

  return (
    <div className="auto-inbox" role="group" aria-label="Auto-inbox settings">
      <Group
        title="Auto-inbox"
        foot="Pemblo sorts your new mail into labels and gets a reply ready where one is needed. You approve every reply before it goes."
      >
        <Row label="Auto-inbox" detail="Turn the sorting and reply drafts on or off.">
          <Switch label="Auto-inbox" on={settings.on} disabled={busy} onChange={(on) => void change({ on })} />
        </Row>
        {needs.map((r) => (
          <Row
            key={r.id}
            label="Pemblo needs permission"
            detail={`To label mail in ${r.email}, allow one more permission.`}
          >
            <button
              type="button"
              className="accounts-button"
              aria-label={`Allow one more permission for ${r.email}`}
              onClick={() => void allow(r)}
            >
              Allow
            </button>
          </Row>
        ))}
      </Group>

      <Group title="Label new mail">
        <Row label="Label new mail" detail="Put each new message under the label that fits.">
          <Switch
            label="Label new mail"
            on={settings.labelNew}
            disabled={busy}
            onChange={(labelNew) => void change({ labelNew })}
          />
        </Row>
        <Row label="Start labels with Pemblo/" detail="Keeps them together in one place in Gmail.">
          <Switch
            label="Start labels with Pemblo/"
            on={settings.prefix}
            disabled={busy}
            onChange={(prefix) => void change({ prefix })}
          />
        </Row>
      </Group>

      {settings.labelNew && <LabelRows settings={settings} setLabel={setLabel} busy={busy} />}

      <Group title="Draft replies">
        <Row label="Get replies ready for" detail="Pemblo writes a reply for you to look over.">
          <SettingsSelect
            label="Get replies ready for"
            value={settings.draftReplies}
            options={REPLIES}
            onChange={(v) => void change({ draftReplies: v as AutoInbox["draftReplies"] })}
          />
        </Row>
        {settings.draftReplies !== "off" && (
          <Row label="Only these kinds" detail="For example: customers, my team. Leave empty for any." stacked>
            <TextInput
              label="Only these kinds"
              value={settings.onlyDraftFor}
              max={500}
              allowEmpty
              onCommit={(onlyDraftFor) => void change({ onlyDraftFor })}
            />
          </Row>
        )}
        <Row label="Reply to scheduling mail" detail="Get a reply ready when someone asks to find a time.">
          <Switch
            label="Reply to scheduling mail"
            on={settings.draftScheduling}
            disabled={busy}
            onChange={(draftScheduling) => void change({ draftScheduling })}
          />
        </Row>
        <Row label="Email me when I'm needed" detail="Tell me when a reply is ready for me to look at.">
          <Switch
            label="Email me when I'm needed"
            on={settings.notifyDraft}
            disabled={busy}
            onChange={(notifyDraft) => void change({ notifyDraft })}
          />
        </Row>
      </Group>
    </div>
  );
}

function LabelRows({
  settings,
  setLabel,
  busy,
}: {
  busy: boolean;
  settings: AutoInbox;
  setLabel: (id: string, next: Partial<AutoInboxLabel>) => Promise<void>;
}) {
  return (
    <Group title="Labels" foot="Say in a few words what belongs under a label, and whether it should leave your inbox.">
      {settings.labels.map((l) => {
        const options = COLORS.some((c) => c.value === l.color)
          ? COLORS
          : [...COLORS, { value: l.color, label: "Other" }];
        return (
          <Row key={l.id} label={l.name} stacked>
            <fieldset className="auto-inbox-label" disabled={busy}>
              <TextInput
                label={`Name of ${l.name}`}
                value={l.name}
                max={40}
                onCommit={(name) => void setLabel(l.id, { name })}
              />
              <SettingsSelect
                label={`Colour of ${l.name}`}
                value={l.color}
                options={options}
                onChange={(color) => void setLabel(l.id, { color })}
              />
              <TextInput
                label={`What belongs under ${l.name}`}
                value={l.rule ?? ""}
                max={300}
                allowEmpty
                placeholder="What belongs here"
                onCommit={(rule) => void setLabel(l.id, { rule: rule || undefined })}
              />
              <span className="auto-inbox-archive">
                Move out of inbox
                <Switch
                  label={`Move ${l.name} out of inbox`}
                  on={l.archive}
                  onChange={(archive) => void setLabel(l.id, { archive })}
                />
              </span>
            </fieldset>
          </Row>
        );
      })}
    </Group>
  );
}
