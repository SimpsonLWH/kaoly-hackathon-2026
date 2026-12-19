import { type KeyboardEvent, useCallback, useEffect, useId, useRef, useState } from "react";
import { AppMark } from "./brand-icon";
import { accountsView, type MenuApp } from "./connected-accounts-model";
import { enabled } from "./features";
import { TIcon } from "./glyphs";
import { GoogleConnections } from "./google-connections";
import { powers } from "./powers-api";
import { PasteKeyForm } from "./powers-integrations";
import { pasteBody } from "./powers-logic";
import type { Integration } from "./powers-types";
import { errorText } from "./settings-parts";
import { useSingleFlight } from "./single-flight";
import { SlackConnection } from "./slack-connection";

// Settings → Connected Accounts: one bordered card with a row per connected app and
// the Google services, then "Connect one more" with every other app. All of it is the
// integrations catalog, so nothing reads "Connected" unless the server says so. Signing in opens the
// app's own page in a new tab; the list reloads when the person comes back to this tab.

export function ConnectedAccounts() {
  const [catalog, setCatalog] = useState<Integration[] | null>(null);
  // One connect, key or disconnect at a time; the pressed button shows busy.
  const { busy, run } = useSingleFlight();
  const [problem, setProblem] = useState<string | null>(null);
  // The paste-a-key form, open for one app. Its values live in the form, so closing it drops them.
  const [pasting, setPasting] = useState<Integration | null>(null);
  const [pasteProblem, setPasteProblem] = useState<string | null>(null);

  const load = useCallback(() => {
    powers
      .integrations()
      .then((r) => {
        setCatalog(r.integrations);
        setProblem(null);
      })
      .catch((err: unknown) => setProblem(errorText(err)));
  }, []);

  useEffect(() => {
    load();
    const back = () => {
      if (document.visibilityState === "visible") load();
    };
    document.addEventListener("visibilitychange", back);
    window.addEventListener("focus", back);
    return () => {
      document.removeEventListener("visibilitychange", back);
      window.removeEventListener("focus", back);
    };
  }, [load]);

  function open(item: Integration) {
    if (item.status !== "available") return;
    if (item.apiKey) {
      setPasteProblem(null);
      setPasting(item);
      return;
    }
    void connect(item);
  }

  function connect(item: Integration) {
    return run(item.id, async () => {
      setProblem(null);
      // A window is opened before the request, so the browser doesn't block it as a pop-up.
      const win = window.open("", "_blank");
      try {
        const { url } = await powers.connectIntegration(item.id);
        if (win) win.location.href = url;
        else location.assign(url);
      } catch (err) {
        win?.close();
        setProblem(errorText(err));
      }
    });
  }

  async function paste(item: Integration, values: Record<string, string>) {
    if (!item.apiKey) return;
    const body = pasteBody(item.app, item.apiKey.fields, values);
    return run(item.id, async () => {
      setPasteProblem(null);
      try {
        await powers.pasteKey(body.app, body.fields);
        setPasting(null);
        load();
      } catch (err) {
        setPasteProblem(errorText(err));
      }
    });
  }

  function disconnect(item: Integration) {
    return run(item.id, async () => {
      setProblem(null);
      try {
        await powers.disconnectIntegration(item.id);
        load();
      } catch (err) {
        setProblem(errorText(err));
      }
    });
  }

  const ownGoogle = enabled("google-connections");
  const view = catalog ? accountsView(catalog, ownGoogle) : null;
  const rows = view ? view.connected.length + view.services.length : 0;

  return (
    <section className="accounts" aria-label="Connected accounts">
      {ownGoogle && <GoogleConnections />}
      {enabled("slack-connection") && <SlackConnection />}
      {!view && !problem && <p className="empty">Loading…</p>}
      {view && rows === 0 && <p className="empty">No accounts connected yet.</p>}
      {view && rows > 0 && (
        <ul className="accounts-card">
          {view.connected.map((item) => (
            <li key={item.id} className="accounts-row">
              <Logo item={item} />
              <div className="accounts-text">
                <span className="accounts-name">{item.name}</span>
                <span className="accounts-line">Active</span>
              </div>
              <div className="accounts-actions">
                <span className="accounts-on">
                  <TIcon name="tick" size={16} />
                  Connected
                </span>
                <button
                  type="button"
                  className="accounts-button"
                  disabled={busy !== null}
                  aria-busy={busy === item.id || undefined}
                  aria-label={`Disconnect ${item.name}`}
                  onClick={() => void disconnect(item)}
                >
                  {busy === item.id ? "Disconnecting…" : "Disconnect"}
                </button>
              </div>
            </li>
          ))}
          {view.services.map((s) => (
            <li key={s.item.id} className="accounts-row">
              <Logo item={s.item} />
              <div className="accounts-text">
                <span className="accounts-name">{s.item.name}</span>
                <span className="accounts-line">{s.line}</span>
                {s.state !== "ready" && <span className="accounts-soon">Not available yet</span>}
              </div>
              <div className="accounts-actions">
                <button
                  type="button"
                  className="accounts-button"
                  disabled={s.state !== "ready" || busy !== null}
                  aria-busy={busy === s.item.id || undefined}
                  aria-label={`Enable ${s.item.name}`}
                  onClick={() => open(s.item)}
                >
                  {busy === s.item.id ? "Opening…" : "Enable"}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {view && <ConnectMenu apps={view.menu} onPick={(item) => busy === null && open(item)} />}
      {pasting?.apiKey && (
        <PasteKeyForm
          key={pasting.id}
          item={pasting}
          apiKey={pasting.apiKey}
          busy={busy === pasting.id}
          problem={pasteProblem}
          onSubmit={(values) => void paste(pasting, values)}
          onCancel={() => {
            setPasting(null);
            setPasteProblem(null);
          }}
        />
      )}
      {problem && (
        <p className="problem" role="alert">
          {problem}
        </p>
      )}
    </section>
  );
}

// The logo tile: the app's brand mark, or its first letter when Split has no mark for it.
function Logo({ item }: { item: Integration }) {
  return (
    <span className="brand-tile accounts-logo" aria-hidden="true">
      <AppMark slug={item.app || item.id} name={item.name} size={26} />
    </span>
  );
}

// The "Connect one more ⌄" control: a button and a menu of apps under it. Apps that can't connect yet
// are listed, greyed, with "Not available yet". Arrow keys move, Return or Space picks, Escape closes
// just the menu.
function ConnectMenu({ apps, onPick }: { apps: MenuApp[]; onPick: (item: Integration) => void }) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const wrap = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const listId = useId();

  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [open]);

  useEffect(() => {
    if (open) document.getElementById(`${listId}-${active}`)?.scrollIntoView({ block: "nearest" });
  }, [open, active, listId]);

  function pick(i: number) {
    const app = apps[i];
    if (!app?.ready) return;
    setOpen(false);
    trigger.current?.focus();
    onPick(app.item);
  }

  function onKey(e: KeyboardEvent) {
    if (!open) {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        setActive(0);
        setOpen(true);
      }
      return;
    }
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      setOpen(false);
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((i) => Math.min(apps.length - 1, i + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => Math.max(0, i - 1));
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      pick(active);
    } else if (e.key === "Tab") {
      setOpen(false);
    }
  }

  if (apps.length === 0) return null;
  return (
    <div className="accounts-more" ref={wrap}>
      {/* biome-ignore lint/a11y/useAriaPropsSupportedByRole: the trigger keeps focus and points aria-activedescendant at the active item so screen readers announce it */}
      <button
        ref={trigger}
        type="button"
        className="accounts-button accounts-more-button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-activedescendant={open ? `${listId}-${active}` : undefined}
        onClick={() => {
          setActive(0);
          setOpen((o) => !o);
        }}
        onKeyDown={onKey}
      >
        Connect one more
        <TIcon name="chevronDown" size={16} />
      </button>
      {open && (
        // biome-ignore lint/a11y/noNoninteractiveElementToInteractiveRole: the list keeps its native ul/li markup for the existing styles; the ARIA role is set on purpose
        <ul id={listId} role="menu" aria-label="Connect one more" className="accounts-menu">
          {apps.map((app, i) => (
            // biome-ignore lint/a11y/useFocusableInteractive: focus stays in the field that drives this list (arrow keys move the active option via aria-activedescendant), so these items are not tab stops
            // biome-ignore lint/a11y/useKeyWithClickEvents: keyboard selection is handled by the trigger's onKeyDown; this item only handles pointer clicks
            <li
              key={app.item.id}
              id={`${listId}-${i}`}
              // biome-ignore lint/a11y/noNoninteractiveElementToInteractiveRole: the list keeps its native ul/li markup for the existing styles; the ARIA role is set on purpose
              role="menuitem"
              aria-disabled={app.ready ? undefined : true}
              className={`accounts-menu-item${i === active ? " active" : ""}${app.ready ? "" : " off"}`}
              onPointerEnter={() => setActive(i)}
              onClick={() => pick(i)}
            >
              <AppMark slug={app.item.app || app.item.id} name={app.item.name} size={18} />
              <span className="accounts-menu-name">{app.item.name}</span>
              {!app.ready && <span className="accounts-menu-note">Not available yet</span>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
