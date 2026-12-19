import { ConvexError } from "./backend/values";
import { useRef, useState } from "react";
import { type SavedLogin, useSavedLogins } from "./data/saved-logins";
import { askConfirm } from "./dialogs";
import { TIcon } from "./glyphs";
import { useLater } from "./use-later";
import "./logins.css";

// Settings → Credentials: the website logins Pemblo may sign in with. The password goes from this form to the server once and
// never comes back: the list shows the site and its dates only, and no model ever sees it.

const PROBLEM = "That didn't work. Try again.";

// Only the server's own sentence is shown (it never holds a value). Anything else gets the fixed line.
function problemText(err: unknown): string {
  return err instanceof ConvexError && typeof err.data === "string" ? err.data : PROBLEM;
}

/**
 * What the person typed, as the server should read it. A bare site name (or host:port) gets https. Anything that already
 * starts with a scheme-like prefix, including a mistyped one such as "https:/x", goes up unchanged so the server's own check
 * reads it (it keeps the real site or refuses it with a plain sentence); we never glue https:// in front of it.
 */
export function siteAddress(typed: string): string {
  const site = typed.trim();
  const hostAndPort = /^[^/:\s]+:\d+(\/|$)/.test(site);
  return /^[a-z][a-z0-9+.-]*:/i.test(site) && !hostAndPort ? site : `https://${site}`;
}

function siteName(origin: string): string {
  return origin.replace(/^https:\/\//, "");
}

function day(ms: number): string {
  return new Date(ms).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

function dates(login: SavedLogin): string {
  const used = login.lastUsedAt === null ? "Not used yet" : `Last used ${day(login.lastUsedAt)}`;
  return login.lastFailedAt === null ? used : `${used} · Last sign-in failed ${day(login.lastFailedAt)}`;
}

export function SavedLogins() {
  const later = useLater();
  const { logins, save, remove } = useSavedLogins();
  const [site, setSite] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const form = useRef<HTMLFormElement>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!site.trim() || !username.trim() || !password) {
      setProblem("Add the website, your username and your password.");
      return;
    }
    setBusy(true);
    setProblem(null);
    const secret = password;
    // The password never stays in the page, saved or not.
    setPassword("");
    try {
      await save({ origin: siteAddress(site), username: username.trim(), secret });
      setSite("");
      setUsername("");
      setAdding(false);
    } catch (err) {
      setProblem(problemText(err));
    } finally {
      // Whatever was typed while the save was away is dropped too, saved or not.
      setPassword("");
      setBusy(false);
    }
  }

  async function confirmRemove(login: SavedLogin) {
    const yes = await askConfirm({
      title: `Remove the ${siteName(login.origin)} login?`,
      body: "Pemblo won't be able to sign in there for you until you save it again.",
      confirmLabel: "Remove",
      danger: true,
    });
    if (!yes) return;
    setProblem(null);
    try {
      await remove(login.origin);
    } catch (err) {
      setProblem(problemText(err));
    }
  }

  // Closing or opening the form drops everything typed in it, the password above all.
  function closeForm() {
    setPassword("");
    setSite("");
    setUsername("");
    setProblem(null);
    setAdding(false);
    later(() => document.querySelector<HTMLElement>(".cred-add")?.focus(), 0);
  }
  function openForm() {
    setPassword("");
    setSite("");
    setUsername("");
    setProblem(null);
    setAdding(true);
  }

  // Edit opens the form on that site: the list never holds a username or password, so both are typed again.
  function edit(login: SavedLogin) {
    setPassword("");
    setSite(siteName(login.origin));
    setUsername("");
    setProblem(null);
    setAdding(true);
    later(() => form.current?.querySelector<HTMLInputElement>("input[aria-label=Username]")?.focus(), 0);
  }

  return (
    <section className="cred-card" aria-labelledby="cred-title">
      <h2 id="cred-title" className="cred-title">
        Saved credentials
      </h2>
      <p className="cred-lede">Save website usernames and passwords for Pemblo to use in future browser sign-ins.</p>
      {logins === undefined && <p className="empty">Loading…</p>}
      {logins?.length === 0 && <p className="empty cred-empty">No credentials saved in Pemblo yet.</p>}
      {logins?.map((l) => (
        <div className="cred-row" key={l.origin}>
          <div className="cred-text">
            <span className="cred-name">{siteName(l.origin)}</span>
            <span className="cred-detail">{dates(l)}</span>
          </div>
          <div className="cred-actions">
            <button
              type="button"
              className="cred-act"
              disabled={busy}
              aria-label={`Edit the ${siteName(l.origin)} login`}
              onClick={() => edit(l)}
            >
              <TIcon name="pencil" size={16} />
              Edit
            </button>
            <button
              type="button"
              className="cred-act danger"
              disabled={busy}
              aria-label={`Delete the ${siteName(l.origin)} login`}
              onClick={() => void confirmRemove(l)}
            >
              <TIcon name="trash" size={16} />
              Delete
            </button>
          </div>
        </div>
      ))}
      {adding ? (
        <form ref={form} className="cred-form" onSubmit={submit} aria-label="Save a login" autoComplete="off">
          <input
            aria-label="Website"
            placeholder="Website, for example linkedin.com"
            maxLength={300}
            disabled={busy}
            value={site}
            onChange={(e) => setSite(e.target.value)}
          />
          <input
            aria-label="Username"
            placeholder="Username or email"
            maxLength={320}
            autoComplete="off"
            disabled={busy}
            value={username}
            onChange={(e) => setUsername(e.target.value)}
          />
          <input
            aria-label="Password"
            placeholder="Password"
            type="password"
            maxLength={1024}
            autoComplete="new-password"
            data-1p-ignore
            data-lpignore="true"
            disabled={busy}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <div className="cred-form-actions">
            <button type="button" className="cred-btn" disabled={busy} onClick={closeForm}>
              Cancel
            </button>
            <button type="submit" className="cred-btn primary" disabled={busy}>
              {busy ? "Saving…" : "Save login"}
            </button>
          </div>
        </form>
      ) : (
        <button type="button" className="cred-btn cred-add" onClick={openForm}>
          <TIcon name="plus" size={16} />
          Add credential
        </button>
      )}
      {problem && (
        <p className="problem" role="alert">
          {problem}
        </p>
      )}
    </section>
  );
}
