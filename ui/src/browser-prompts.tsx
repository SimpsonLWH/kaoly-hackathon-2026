import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import type { CardDetails } from "./data/actions";
import type { BrowserPromptRow } from "./data/browser-prompts";
import { useThreadData } from "./data/thread-source";
import { hostOf } from "./model";
import { FADE } from "./motion";
import "./needs-go.css";

// The cards the browser waits on, above the composer: a sign-in the owner types, a code, a saved login to use, a check to finish.
// The login goes straight to the server and is never shown again; once it is sent the thread says only that it arrived.

function Head({ agent, onCancel, busy }: { agent: string; onCancel: () => void; busy: boolean }) {
  return (
    <header className="needs-go-head">
      <span className="needs-go-kicker">{`${agent} needs your attention`}</span>
      <span className="needs-go-actions">
        <button type="button" className="needs-go-link" disabled={busy} onClick={onCancel}>
          Dismiss
        </button>
      </span>
    </header>
  );
}

function SignInForm({
  agent,
  row,
  site,
  busy,
  onSend,
  onCancel,
}: {
  agent: string;
  row: BrowserPromptRow;
  site: string;
  busy: boolean;
  onSend: (username: string, secret: string, save: boolean) => void;
  onCancel: () => void;
}) {
  const [username, setUsername] = useState("");
  const [secret, setSecret] = useState("");
  const [shown, setShown] = useState(false);
  const [save, setSave] = useState(true);
  const ready = username.trim() !== "" && secret !== "";
  return (
    <motion.form
      className="needs-go ask-card"
      aria-label={`${agent} needs your attention`}
      data-prompt={row.id}
      onSubmit={(e) => {
        e.preventDefault();
        if (ready && !busy) onSend(username, secret, save);
      }}
      {...FADE}
    >
      <Head agent={agent} onCancel={onCancel} busy={busy} />
      <h3 className="needs-go-question">How do you sign in?</h3>
      <p className="needs-go-reason">{row.origin}</p>
      <p className="needs-go-reason">{`Sign in to ${site} so your AI employee can carry on.`}</p>
      <p className="needs-go-reason">You can remove saved logins any time in Settings.</p>
      <div className="needs-go-answer">
        <input
          aria-label="Email or phone"
          placeholder="Email or phone"
          autoComplete="username"
          maxLength={320}
          value={username}
          disabled={busy}
          onChange={(e) => setUsername(e.target.value)}
        />
      </div>
      <div className="needs-go-answer">
        <input
          aria-label="Password"
          placeholder="Password"
          type={shown ? "text" : "password"}
          autoComplete="current-password"
          maxLength={1024}
          value={secret}
          disabled={busy}
          onChange={(e) => setSecret(e.target.value)}
        />
        <button
          type="button"
          className="needs-go-option"
          aria-pressed={shown}
          disabled={busy}
          onClick={() => setShown((v) => !v)}
        >
          {shown ? "Hide" : "Show"}
        </button>
      </div>
      <label className="needs-go-reason">
        <input type="checkbox" checked={save} disabled={busy} onChange={(e) => setSave(e.target.checked)} /> Remember
        this login for next time
      </label>
      <div className="needs-go-options" role="group" aria-label="Sign in">
        <button type="submit" className="needs-go-option primary" disabled={!ready || busy}>
          {busy ? "…" : "Save and continue"}
        </button>
        <button type="button" className="needs-go-option" disabled={busy} onClick={onCancel}>
          Cancel
        </button>
      </div>
    </motion.form>
  );
}

function CodeForm({
  agent,
  site,
  busy,
  onSend,
  onCancel,
}: {
  agent: string;
  site: string;
  busy: boolean;
  onSend: (code: string) => void;
  onCancel: () => void;
}) {
  const [code, setCode] = useState("");
  return (
    <motion.form
      className="needs-go ask-card"
      aria-label={`${agent} needs your attention`}
      onSubmit={(e) => {
        e.preventDefault();
        if (code.trim() !== "" && !busy) onSend(code);
      }}
      {...FADE}
    >
      <Head agent={agent} onCancel={onCancel} busy={busy} />
      <h3 className="needs-go-question">{`${site} sent you a code`}</h3>
      <div className="needs-go-answer">
        <input
          aria-label="Code"
          placeholder="Code"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={16}
          value={code}
          disabled={busy}
          onChange={(e) => setCode(e.target.value)}
        />
        <button type="submit" className="needs-go-option primary" disabled={code.trim() === "" || busy}>
          Continue
        </button>
      </div>
    </motion.form>
  );
}

function CardForm({
  agent,
  site,
  busy,
  onSend,
  onCancel,
}: {
  agent: string;
  site: string;
  busy: boolean;
  onSend: (details: CardDetails) => void;
  onCancel: () => void;
}) {
  const [number, setNumber] = useState("");
  const [expiry, setExpiry] = useState("");
  const [cvc, setCvc] = useState("");
  const [name, setName] = useState("");
  const ready = number.trim() !== "" && expiry.trim() !== "" && cvc.trim() !== "" && name.trim() !== "";
  const field = {
    autoCorrect: "off",
    autoCapitalize: "off",
    spellCheck: false,
    disabled: busy,
    // The details belong to this form only: no browser history, no saved suggestions beyond the owner's own autofill.
    "data-private": "",
  } as const;
  return (
    <motion.form
      className="needs-go ask-card"
      aria-label={`${agent} needs your attention`}
      onSubmit={(e) => {
        e.preventDefault();
        if (!ready || busy) return;
        // Sent once, then wiped from this form at once: nothing of the card stays in the page's state.
        onSend({ number, expiry, cvc, name });
        setNumber("");
        setExpiry("");
        setCvc("");
        setName("");
      }}
      {...FADE}
    >
      <Head agent={agent} onCancel={onCancel} busy={busy} />
      <h3 className="needs-go-question">{`Enter your card for ${site}`}</h3>
      <p className="needs-go-reason">
        You type it here and it goes straight into the payment page. Your AI employee never sees it, and it is not saved.
      </p>
      <div className="needs-go-answer">
        <input
          {...field}
          aria-label="Card number"
          placeholder="Card number"
          inputMode="numeric"
          autoComplete="cc-number"
          maxLength={32}
          value={number}
          onChange={(e) => setNumber(e.target.value)}
        />
      </div>
      <div className="needs-go-answer">
        <input
          {...field}
          aria-label="Expiry"
          placeholder="MM/YY"
          inputMode="numeric"
          autoComplete="cc-exp"
          maxLength={9}
          value={expiry}
          onChange={(e) => setExpiry(e.target.value)}
        />
        <input
          {...field}
          aria-label="Security code"
          placeholder="Security code"
          type="password"
          inputMode="numeric"
          autoComplete="cc-csc"
          maxLength={4}
          value={cvc}
          onChange={(e) => setCvc(e.target.value)}
        />
      </div>
      <div className="needs-go-answer">
        <input
          {...field}
          aria-label="Name on card"
          placeholder="Name on card"
          autoComplete="cc-name"
          maxLength={80}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </div>
      <div className="needs-go-options" role="group" aria-label="Enter your card">
        <button type="submit" className="needs-go-option primary" disabled={!ready || busy}>
          {busy ? "…" : "Fill in the card"}
        </button>
        <button type="button" className="needs-go-option" disabled={busy} onClick={onCancel}>
          Cancel
        </button>
      </div>
    </motion.form>
  );
}

/** The browser's cards for one thread, soonest to run out first. */
export function BrowserPrompts({ agent, threadId }: { agent: string; threadId: string }) {
  const { useThreadBrowserPrompts, actions } = useThreadData();
  const rows = useThreadBrowserPrompts(threadId);
  const [busy, setBusy] = useState<ReadonlySet<string>>(new Set());
  // Cards just answered, so the thread can say they arrived while the page carries on.
  const [received, setReceived] = useState<ReadonlySet<string>>(new Set());
  const [cardSent, setCardSent] = useState(false);
  const run = async (id: string, work: () => Promise<boolean>, arrived: boolean, card = false) => {
    setBusy((b) => new Set(b).add(id));
    const ok = await work();
    if (ok && arrived) setReceived((r) => new Set(r).add(id));
    if (ok && card) setCardSent(true);
    // On success the card stays shut until it leaves the list; on a failure it opens up again with the app's problem line.
    if (!ok)
      setBusy((b) => {
        const next = new Set(b);
        next.delete(id);
        return next;
      });
  };
  return (
    <>
      <AnimatePresence initial={false}>
        {rows.map((row) => {
          const site = hostOf(row.origin) || row.origin;
          const isBusy = busy.has(row.id);
          const cancel = () => void run(row.id, () => actions.cancelPrompt(row.id), false);
          if (row.kind === "sign_in")
            return (
              <SignInForm
                key={row.id}
                agent={agent}
                row={row}
                site={site}
                busy={isBusy}
                onSend={(u, s, save) => void run(row.id, () => actions.answerSignIn(row.id, u, s, save), true)}
                onCancel={cancel}
              />
            );
          if (row.kind === "code")
            return (
              <CodeForm
                key={row.id}
                agent={agent}
                site={site}
                busy={isBusy}
                onSend={(c) => void run(row.id, () => actions.answerCode(row.id, c), true)}
                onCancel={cancel}
              />
            );
          if (row.kind === "card")
            return (
              <CardForm
                key={row.id}
                agent={agent}
                site={site}
                busy={isBusy}
                onSend={(d) => void run(row.id, () => actions.enterCard(row.id, d), false, true)}
                onCancel={cancel}
              />
            );
          if (row.kind === "use_saved_login")
            return (
              <motion.section
                key={row.id}
                className="needs-go ask-card"
                aria-label={`${agent} needs your attention`}
                {...FADE}
              >
                <Head agent={agent} onCancel={cancel} busy={isBusy} />
                <h3 className="needs-go-question">{`Use your saved login for ${site}?`}</h3>
                <div className="needs-go-options" role="group" aria-label="Use your saved login">
                  <button
                    type="button"
                    className="needs-go-option primary"
                    disabled={isBusy}
                    onClick={() => void run(row.id, () => actions.answerUseSaved(row.id, true), false)}
                  >
                    Yes, use it
                  </button>
                  <button type="button" className="needs-go-option" disabled={isBusy} onClick={cancel}>
                    No
                  </button>
                </div>
              </motion.section>
            );
          return (
            <motion.section
              key={row.id}
              className="needs-go ask-card"
              aria-label={`${agent} needs your attention`}
              {...FADE}
            >
              <Head agent={agent} onCancel={cancel} busy={isBusy} />
              <h3 className="needs-go-question">{`${site} wants you to finish a check`}</h3>
              <p className="needs-go-reason">
                Finish it on your phone or on the page below. Your AI employee carries on when it is done.
              </p>
            </motion.section>
          );
        })}
      </AnimatePresence>
      {rows.length === 0 && cardSent && (
        <p className="needs-go-reason" role="status">
          Card details sent to the page
        </p>
      )}
      {rows.length === 0 && received.size > 0 && (
        <p className="needs-go-reason" role="status">
          Sign-in details received
        </p>
      )}
    </>
  );
}
