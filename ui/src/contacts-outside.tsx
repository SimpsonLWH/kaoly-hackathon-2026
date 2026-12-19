import { useState } from "react";
import { CONVEX_URL } from "./data/backend";
import { type AllowedSender, useOutside, useOutsideActions } from "./data/contacts";
import { askConfirm } from "./dialogs";
import { siteUrl } from "./picture";
import { errorText, Group, RemoveButton, Row, Switch } from "./settings-parts";
import { Button } from "./ui";
import { useLater } from "./use-later";

// Contacts → Other assistants (convex/a2aHandoff.ts): who may mail your AI employee a request, and the public description of your AI employee.

const cardUrl = (handle: string) => `${CONVEX_URL ? siteUrl(CONVEX_URL) : ""}/.well-known/agent-card/${handle}`;

export function OutsideAssistants() {
  const later = useLater();
  const { settings, senders, card } = useOutside();
  const actions = useOutsideActions();
  const [address, setAddress] = useState("");
  const [label, setLabel] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  if (settings === undefined || senders === undefined) return null;

  async function run(go: () => Promise<unknown>): Promise<boolean> {
    setProblem(null);
    try {
      await go();
      return true;
    } catch (err) {
      setProblem(errorText(err));
      return false;
    }
  }

  async function turnOffHandoffs() {
    const ok = await askConfirm({
      title: "Stop taking requests from other assistants?",
      body: "Requests waiting for you are dropped, and any you took on stop.",
      confirmLabel: "Turn off",
      danger: true,
    });
    if (ok) await run(() => actions.setAcceptHandoffs(false));
  }

  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (!address.trim()) return;
    if (await run(() => actions.allowSender(address.trim(), label.trim()))) {
      setAddress("");
      setLabel("");
    }
  }

  async function remove(s: AllowedSender) {
    const ok = await askConfirm({
      title: `Stop accepting requests from ${s.label}?`,
      body: "Requests from them that are waiting or running stop.",
      confirmLabel: "Remove",
      danger: true,
    });
    if (ok) await run(() => actions.removeSender(s._id));
  }

  async function turnOnPage() {
    const ok = await askConfirm({
      title: "Show a public page?",
      body: "Anyone with its link can see your AI employee's name and how to send it a request. It shows nothing about you.",
      confirmLabel: "Show it",
    });
    if (ok) await run(() => actions.setCard(true));
  }

  async function copyLink(handle: string) {
    try {
      await navigator.clipboard.writeText(cardUrl(handle));
      setCopied(true);
      later(() => setCopied(false), 2000);
    } catch {
      setProblem("Couldn't copy the link. Try again.");
    }
  }

  async function newAddress() {
    const ok = await askConfirm({
      title: "Get a new link?",
      body: "The old link stops working. Anyone you gave it to will need the new one.",
      confirmLabel: "Get new link",
    });
    if (ok) await run(() => actions.setCard(true, true));
  }

  return (
    <>
      <Group
        title="Other assistants"
        foot="An assistant outside Kaoly can mail yours a request from an address you allow. It waits here for your yes."
      >
        <Row
          label="Take requests from other assistants"
          detail={settings.acceptHandoffs ? undefined : "Off until you turn it on."}
        >
          <Switch
            label="Take requests from other assistants"
            on={settings.acceptHandoffs}
            onChange={(on) => (on ? void run(() => actions.setAcceptHandoffs(true)) : void turnOffHandoffs())}
          />
        </Row>
        {senders.map((s) => (
          <div className="team-member" key={s._id}>
            <div className="team-member-head">
              <div className="settings-row-text">
                <span className="settings-label">{s.label}</span>
                <span className="row-detail">{s.address}</span>
              </div>
              <RemoveButton label={`Remove ${s.label}`} onClick={() => void remove(s)} />
            </div>
          </div>
        ))}
        <form className="email-form team-invite" onSubmit={add} aria-label="Allow an address">
          <input
            aria-label="Their address"
            placeholder="Their email address"
            type="email"
            maxLength={254}
            value={address}
            onChange={(e) => setAddress(e.target.value)}
          />
          <input
            aria-label="Name for them"
            placeholder="Name for them"
            maxLength={60}
            value={label}
            onChange={(e) => setLabel(e.target.value)}
          />
          <Button kind="glass" type="submit" disabled={!address.trim()}>
            Allow
          </Button>
        </form>
      </Group>
      <Group
        title="Your AI employee's public page"
        foot="A short public description of your AI employee: its name, and how to send it a request if you take them. It shows nothing about you."
      >
        <Row label="Show a public page" detail={settings.cardEnabled ? undefined : "Off until you turn it on."}>
          <Switch
            label="Show a public page"
            on={settings.cardEnabled}
            onChange={(on) => (on ? void turnOnPage() : void run(() => actions.setCard(false)))}
          />
        </Row>
        {settings.cardEnabled && card && (
          <Row label="Your public page is on" detail="Copy its link to give to whoever should find it.">
            <Button kind="text" onClick={() => void copyLink(card.handle)}>
              {copied ? "Copied" : "Copy link"}
            </Button>
            <Button kind="text" onClick={() => void newAddress()}>
              New link
            </Button>
          </Row>
        )}
      </Group>
      {problem && (
        <p className="problem" role="alert">
          {problem}
        </p>
      )}
    </>
  );
}
